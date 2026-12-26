const rows = $('Prepare Gemini request').first().json.rows;
const parts = $input.first().json.candidates?.[0]?.content?.parts || [];
const results = JSON.parse(parts.filter((part) => !part.thought).map((part) => part.text || '').join(''));
if (!Array.isArray(results)) throw new Error('Gemini did not return a list');

const points = (value, max, label) => {
  if (!Number.isFinite(value)) throw new Error(`${label} is not a number`);
  return Math.min(max, Math.max(0, Math.round(value)));
};

return rows.map((source, index) => {
  const row = { ...source };
  try {
    const matches = results.filter((entry) => entry?.id === index + 1);
    if (matches.length !== 1) throw new Error(`Expected 1 result, got ${matches.length}`);
    const result = matches[0];
    const customers = points(result.business_customers, 40, 'business_customers');
    const revenue = points(result.recurring_revenue, 20, 'recurring_revenue');
    const need = points(result.sales_support_need, 40, 'sales_support_need');
    if (typeof result.sells_crm !== 'boolean' || typeof result.large_group !== 'boolean') throw new Error('A yes or no value is missing');
    if (!String(result.reason || '').trim()) throw new Error('The reason is missing');
    const crm = result.sells_crm ? -40 : 0;
    const group = result.large_group ? -15 : 0;

    row.status = 'scored';
    row.status_reason = null;
    row.score = Math.min(100, Math.max(1, customers + revenue + need + crm + group));
    row.score_reason = `${String(result.reason).trim()} Points: business customers ${customers}/40, recurring revenue ${revenue}/20, sales and support need ${need}/40, sells CRM ${crm}, large group ${group}.`;
  } catch (error) {
    row.status = 'review';
    row.status_reason = `Gemini gave no usable score: ${error.message}`.slice(0, 300);
  }
  return { json: { row }, pairedItem: 0 };
});
