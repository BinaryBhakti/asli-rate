// Which RBI rules are worth showing for this offer. Text is in strings.js. Read at the source on 26 Dec 2026.
const RBI = (id) => `https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=${id}`;
export const LINK = { kfs: RBI(12663), exit: RBI(12848), prepay: RBI(12878), insurance: RBI(13485), complain: 'https://cms.rbi.org.in' };

export function rightsFor(offer, signs = [], paper = null) {
  return ['kfs', 'insurance', 'prepay', 'exit', 'complain'].filter((k) => (
    k === 'insurance' ? signs.includes('forced') || paper?.fees?.insurance > 0
      : k === 'prepay' ? offer.months >= 12 || Boolean(paper?.terms?.foreclosure)
      : true));
}
