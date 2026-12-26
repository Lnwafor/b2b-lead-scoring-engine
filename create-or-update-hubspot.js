const leads = $('Good enough for HubSpot?').all().map((item) => item.json);
const searches = $input.all().map((item) => item.json);

if (leads.length !== searches.length) {
  throw new Error(`Expected ${leads.length} HubSpot searches, got ${searches.length}`);
}

return leads.map((lead, index) => {
  const matches = searches[index].results;
  if (!Array.isArray(matches)) throw new Error(`HubSpot search failed for ${lead.domain_key}`);

  const score = {
    ai_lead_score: String(lead.score),
    ai_score_reason: lead.score_reason,
  };
  const existing = matches[0];

  return {
    json: {
      lead_key: lead.lead_key,
      method: existing ? 'PATCH' : 'POST',
      path: existing ? `/${existing.id}` : '',
      body: {
        properties: existing
          ? score
          : {
              name: lead.company_name,
              domain: lead.domain_key,
              city: lead.city || '',
              country: lead.country || '',
              description: lead.description || '',
              industry: 'COMPUTER_SOFTWARE',
              ...score,
            },
      },
    },
    pairedItem: index,
  };
});
