// Ahmad bids on an auction, then Sami bids above him: Ahmad's inbox gets "You've been outbid".
// Input: LISTING (an auction no other flow touches). Each run bids one step above the last.
const base = (typeof API !== 'undefined' ? API : 'http://localhost:4000') + '/v1';
const headers = { 'Content-Type': 'application/json' };
function signIn(email) {
  const r = http.post(base + '/auth/login', { headers: headers, body: JSON.stringify({ email: email, password: 'madmoon1234' }) });
  const token = json(r.body).token;
  if (!token) throw new Error('Log-in failed for ' + email + ': ' + r.body);
  return { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
}
function bid(auth, who) {
  const listing = json(http.get(base + '/listings/' + LISTING, { headers: headers }).body);
  const amount = listing.priceFils + listing.auction.incrementFils;
  const r = http.post(base + '/listings/' + LISTING + '/bids', { headers: auth, body: JSON.stringify({ amountFils: amount }) });
  if (r.status !== 201) throw new Error(who + "'s bid failed: " + r.status + ' ' + r.body);
}
bid(signIn('ahmad@madmoondeals.com'), 'Ahmad');
bid(signIn('sami@demo.madmoondeals.com'), 'Sami');
