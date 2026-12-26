// The driver's own list (GET /courier/deliveries) carries the exact place the
// buyer shared in 14-saved-location.yaml. Input: output.orderId.
const base = (typeof API !== 'undefined' ? API : 'http://localhost:4000') + '/v1';
const login = http.post(base + '/auth/login', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'courier@madmoondeals.com', password: 'madmoon1234' }),
});
const list = json(http.get(base + '/courier/deliveries', { headers: { Authorization: 'Bearer ' + json(login.body).token } }).body);
const mine = list.filter(d => d.orderId === output.orderId)[0];
if (!mine) throw new Error('The driver has no delivery ' + output.orderId);
const spot = mine.dropoff.spot;
if (!spot || Math.abs(spot.lat - 31.98765) > 0.0005 || Math.abs(spot.lng - 35.84123) > 0.0005) throw new Error('Wrong place: ' + JSON.stringify(mine));
