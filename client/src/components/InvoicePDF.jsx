import React from 'react';
import { Document, Page, Text, View, StyleSheet, pdf } from '@react-pdf/renderer';

const YOUR_NAME    = 'Dave Lemaire';
const YOUR_ADDRESS = '141 Indian Village Rd';
const YOUR_CITY    = 'Shapleigh ME 04076';

const styles = StyleSheet.create({
  page: { padding: 48, fontFamily: 'Helvetica', fontSize: 10, color: '#1a1a2e' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 36 },
  from: { flex: 1 },
  fromName: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  fromDetail: { fontSize: 9, color: '#666', marginBottom: 2 },
  invoiceBlock: { textAlign: 'right' },
  invoiceTitle: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: '#1e40af', marginBottom: 8 },
  invoiceMeta: { fontSize: 9, color: '#444', marginBottom: 3 },
  divider: { borderBottom: '1.5 solid #e2e8f0', marginBottom: 20 },
  section: { marginBottom: 24 },
  sectionLabel: { fontSize: 8, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  billTo: { fontSize: 10, lineHeight: 1.5 },
  table: { width: '100%' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1e40af', color: 'white', padding: '6 8', marginBottom: 1 },
  tableRow: { flexDirection: 'row', padding: '5 8', borderBottom: '0.5 solid #e2e8f0' },
  tableRowAlt: { flexDirection: 'row', padding: '5 8', borderBottom: '0.5 solid #e2e8f0', backgroundColor: '#f8fafc' },
  colDate: { width: '12%', fontSize: 9 },
  colClient: { width: '14%', fontSize: 9 },
  colDesc: { flex: 1, paddingRight: 8 },
  colHours: { width: '9%', textAlign: 'right' },
  colRate: { width: '12%', textAlign: 'right' },
  colAmount: { width: '14%', textAlign: 'right', fontFamily: 'Helvetica-Bold' },
  headerText: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: 'white' },
  grandTotalRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12, paddingTop: 6, borderTop: '1.5 solid #1e40af' },
  grandLabel: { width: 120, textAlign: 'right', fontFamily: 'Helvetica-Bold', marginRight: 16, fontSize: 11 },
  grandValue: { width: 80, textAlign: 'right', fontFamily: 'Helvetica-Bold', fontSize: 11, color: '#1e40af' },
  notes: { marginTop: 32, paddingTop: 12, borderTop: '0.5 solid #e2e8f0' },
  notesLabel: { fontSize: 8, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  notesText: { fontSize: 9, color: '#555', lineHeight: 1.5 },
});

function fmt(n) {
  return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function InvoiceDocument({ invoice }) {
  const entries = invoice.entries || [];
  const subtotal = entries.reduce((s, e) => s + e.hours * (e.rate ?? e.default_rate ?? 0), 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.from}>
            <Text style={styles.fromName}>{YOUR_NAME}</Text>
            <Text style={styles.fromDetail}>{YOUR_ADDRESS}</Text>
            <Text style={styles.fromDetail}>{YOUR_CITY}</Text>
          </View>
          <View style={styles.invoiceBlock}>
            <Text style={styles.invoiceTitle}>INVOICE</Text>
            <Text style={styles.invoiceMeta}>Invoice #: {invoice.invoice_number}</Text>
            <Text style={styles.invoiceMeta}>Date: {invoice.issue_date}</Text>
            {invoice.due_date && <Text style={styles.invoiceMeta}>Due: {invoice.due_date}</Text>}
            {invoice.terms && <Text style={styles.invoiceMeta}>Terms: {invoice.terms}</Text>}
            <Text style={{ ...styles.invoiceMeta, marginTop: 4, fontFamily: 'Helvetica-Bold', color: invoice.status === 'paid' ? '#16a34a' : '#d97706' }}>
              {invoice.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Bill To */}
        {(invoice.client_name || invoice.client_email || invoice.client_address) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Bill To</Text>
            <Text style={styles.billTo}>{invoice.client_name}</Text>
            {invoice.client_email && <Text style={styles.billTo}>{invoice.client_email}</Text>}
            {invoice.client_address && <Text style={styles.billTo}>{invoice.client_address}</Text>}
          </View>
        )}

        {/* Line Items */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={{ ...styles.headerText, ...styles.colDate }}>Date</Text>
            <Text style={{ ...styles.headerText, ...styles.colClient }}>Client</Text>
            <Text style={{ ...styles.headerText, ...styles.colDesc }}>Description</Text>
            <Text style={{ ...styles.headerText, ...styles.colHours }}>Hours</Text>
            <Text style={{ ...styles.headerText, ...styles.colRate }}>Rate</Text>
            <Text style={{ ...styles.headerText, ...styles.colAmount }}>Amount</Text>
          </View>
          {entries.map((e, i) => {
            const rate = e.rate ?? e.default_rate ?? 0;
            const amount = e.hours * rate;
            return (
              <View key={e.id} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
                <Text style={styles.colDate}>{e.date}</Text>
                <Text style={styles.colClient}>{e.client_name || '—'}</Text>
                <Text style={styles.colDesc}>{[e.project, e.description].filter(Boolean).join(' — ') || '—'}</Text>
                <Text style={styles.colHours}>{e.hours}h</Text>
                <Text style={styles.colRate}>{fmt(rate)}</Text>
                <Text style={styles.colAmount}>{fmt(amount)}</Text>
              </View>
            );
          })}
        </View>

        {/* Total */}
        <View style={styles.grandTotalRow}>
          <Text style={styles.grandLabel}>Total Due</Text>
          <Text style={styles.grandValue}>{fmt(subtotal)}</Text>
        </View>

        {/* Notes */}
        {invoice.notes && (
          <View style={styles.notes}>
            <Text style={styles.notesLabel}>Notes</Text>
            <Text style={styles.notesText}>{invoice.notes}</Text>
          </View>
        )}
      </Page>
    </Document>
  );
}

export async function downloadInvoicePDF(invoice) {
  const blob = await pdf(<InvoiceDocument invoice={invoice} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `invoice-${invoice.invoice_number}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export default InvoiceDocument;
