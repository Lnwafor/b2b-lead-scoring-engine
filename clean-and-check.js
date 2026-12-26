const settings = $('Settings').first().json;
const rows = $('Read CSV').all().map((item) => item.json);
const excluded = new Map(
  $input.all().filter((item) => item.json.domain_key).map((item) => [item.json.domain_key.toLowerCase(), item.json.reason])
);

const text = (value) => String(value ?? '').trim();

const toDomain = (value) =>
  text(value).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[\/?#]/)[0].replace(/\.$/, '');

const toRange = (value) => {
  const numbers = text(value).replace(/[.,](?=\d{3})/g, '').match(/\d+/g);
  if (!numbers) return { min: null, max: null };
  const min = Number(numbers[0]);
  if (numbers[1]) return { min, max: Number(numbers[1]) };
  return { min, max: text(value).includes('+') ? null : min };
};

const seen = new Set();
const output = [];

rows.forEach((source, index) => {
  const name = text(source.company_name);
  if (!name && !text(source.domain)) return;

  const domain = toDomain(source.domain);
  const validDomain = /^[^\s@]+\.[a-z]{2,}$/.test(domain);
  const range = toRange(source.employees);
  const missing = ['company_name', 'domain', 'employees', 'industry', 'country', 'description'].filter((key) => !text(source[key]));

  let status = 'to_score';
  let reason = '';
  let leadKey = domain;

  if (!validDomain) {
    status = 'review';
    reason = 'No valid domain';
    leadKey = `no-domain:${name.toLowerCase()}:${index + 1}`;
  } else if (seen.has(domain)) {
    status = 'duplicate';
    reason = `Same domain as an earlier row: ${domain}`;
    leadKey = `duplicate:${domain}:${index + 1}`;
  } else if (excluded.has(domain)) {
    status = 'excluded';
    reason = excluded.get(domain);
  } else if (missing.length || range.min === null) {
    status = 'review';
    reason = `Missing or unreadable data: ${missing.join(', ') || 'employees'}`;
  } else if (!/^(germany|deutschland|de)$/i.test(text(source.country))) {
    status = 'out_of_icp';
    reason = `Country is ${text(source.country)}`;
  } else if (range.min < 50 || range.max === null || range.max > 500) {
    status = 'out_of_icp';
    reason = `Company size is ${text(source.employees)}`;
  } else if (!/software|saas/i.test(text(source.industry))) {
    status = 'out_of_icp';
    reason = `Industry is ${text(source.industry)}`;
  }

  if (validDomain) seen.add(domain);

  const row = {
    lead_key: leadKey,
    company_name: name || null,
    domain_key: validDomain ? domain : null,
    employees_min: range.min,
    employees_max: range.max,
    industry: text(source.industry) || null,
    city: text(source.city) || null,
    country: text(source.country) || null,
    description: text(source.description) || null,
    linkedin_url: text(source.linkedin_url) || null,
    status,
    status_reason: reason || null,
    missing_data: missing.join(', ') || 'none',
    score: null,
    score_reason: null,
    is_test: /^TEST\b/.test(name),
    updated_at: new Date().toISOString(),
  };

  output.push({ json: { status, row } });
});

return output;
