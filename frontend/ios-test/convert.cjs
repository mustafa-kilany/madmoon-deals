// The Android flows, changed where an iPhone differs: writes .maestro-ios/ from .maestro/ (temporary, ios-test branch).
const fs = require('fs'); const path = require('path');
const from = path.join(__dirname, '../.maestro'); const to = path.join(__dirname, '../.maestro-ios');
fs.rmSync(to, { recursive: true, force: true }); fs.cpSync(from, to, { recursive: true });
const PICK = `appId: com.madmoondeals
---
- extendedWaitUntil:
    visible: "Photo, .*"
    timeout: 20000
- tapOn:
    text: "Photo, .*"
    index: 0
- extendedWaitUntil:
    notVisible: "Photo, .*"
    timeout: 20000
`;
const files = [...fs.readdirSync(to), ...fs.readdirSync(to + '/subflows').map(f => 'subflows/' + f)].filter(f => /^(\d\d-|subflows\/).*yaml$/.test(f));
for (const f of files) {
  let s = fs.readFileSync(`${to}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  // No Back button on an iPhone: the page's own arrow.
  s = s.replace(/^( *)- back$/gm, '$1- tapOn: "Back"');
  // Maestro can't always close an iPhone's keyboard: not what these flows are about.
  s = s.replace(/^( *)- hideKeyboard$/gm, '$1- hideKeyboard:\n$1    optional: true');
  // The crop tool's own button (its text comes from the app).
  s = s.replace(/^- extendedWaitUntil:\n    visible:\n      id: ".*menu_crop"\n    timeout: 10000\n- tapOn:\n    id: ".*menu_crop"$/m, '- extendedWaitUntil:\n    visible: "Use this"\n    timeout: 15000\n- tapOn: "Use this"');
  // Apple offers to save the password after a log-in, over the app.
  s = s.replace(/^- tapOn: "LOG IN"$/m, '- tapOn: "LOG IN"\n- extendedWaitUntil:\n    visible: "Save Password.*"\n    timeout: 15000\n    optional: true\n- tapOn:\n    text: "Not Now"\n    optional: true');
  if (f.endsWith('pick-first-photo.yaml')) s = PICK;
  fs.writeFileSync(`${to}/${f}`, s);
}
console.log(files.length + ' flows written for iPhone');
