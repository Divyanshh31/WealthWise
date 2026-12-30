export const sampleAgreement = {
  document: 'Fictional home loan agreement',
  passages: [
    {page: 1, heading: 'Loan and interest', text: 'The loan has a fixed annual interest rate of 8.5% and a term of 120 monthly instalments.', terms: ['interest', 'rate', 'term', 'instalment']},
    {page: 2, heading: 'Prepayment', text: 'The borrower may prepay part or all of the outstanding principal after the first six monthly instalments. No prepayment fee applies.', terms: ['prepay', 'prepayment', 'principal', 'early']},
    {page: 3, heading: 'Late payments', text: 'A late payment fee of ₹350 applies if a scheduled instalment remains unpaid for more than seven calendar days after its due date.', terms: ['late', 'overdue', 'penalty', 'missed']},
  ],
};

export function retrieveSamplePassage(question: string) {
  const terms = new Set(question.toLowerCase().match(/[a-z]+/g));
  const ranked = sampleAgreement.passages.map(passage => ({
    passage,
    score: passage.terms.filter(term => terms.has(term)).length,
  })).sort((a,b) => b.score - a.score);
  return ranked[0].score > 0 ? ranked[0].passage : undefined;
}
