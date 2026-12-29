// The Android flows, changed where an iPhone differs: writes .maestro-ios/ from .maestro/ (temporary, ios-test branch).
const fs = require('fs'); const path = require('path');
const from = path.join(__dirname, '../.maestro'); const to = path.join(__dirname, '../.maestro-ios');
fs.rmSync(to, { recursive: true, force: true }); fs.cpSync(from, to, { recursive: true });
// Today's photos only: older ones have a year, and the whole grid is named after all of its photos together.
const TODAY = 'Photo, [A-Za-z]+ [0-9]+, [0-9]+:[0-9]+.[AP]M';
const PICK = `appId: com.madmoondeals
---
- evalScript: \${output.picked = "no"}
- extendedWaitUntil:
    visible: "${TODAY}"
    timeout: 20000
    optional: true
- runFlow:
    when:
      visible: "${TODAY}"
    commands:
      - tapOn:
          text: "${TODAY}"
          index: 0
      - evalScript: \${output.picked = "yes"}
      - runFlow: # several photos can be chosen: the picker waits for Add
          when:
            visible: "(Add|Done)"
          commands:
            - tapOn: "(Add|Done)"
      - extendedWaitUntil:
          notVisible: "${TODAY}"
          timeout: 20000
- runFlow: # Apple's photo window sometimes tells the test nothing about its photos: the newest is at the top left
    when:
      true: \${output.picked != "yes"}
    commands:
      - tapOn:
          point: "16%,31%"
      - runFlow: # several photos can be chosen: the picker waits for Add
          when:
            visible: "(Add|Done)"
          commands:
            - tapOn: "(Add|Done)"
`;
const files = [...fs.readdirSync(to), ...fs.readdirSync(to + '/subflows').map(f => 'subflows/' + f)].filter(f => /^(\d\d-|subflows\/).*yaml$/.test(f));
for (const f of files) {
  let s = fs.readFileSync(`${to}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  // No Back button on an iPhone: the page's own arrow.
  s = s.replace(/^( *)- back$/gm, '$1- tapOn: "Back"');
  // The iPhone's screen is shorter: bring things to its middle, above the keyboard.
  s = s.replace(/^( *)- scrollUntilVisible:.*\n(?:\1  +.*\n)+/gm, (block, pad) => /centerElement|direction: UP|Price \(JOD\)/.test(block) ? block : block.replace(/\n/, '\n' + pad + '    centerElement: true\n'));
  // Buttons at the end of a page can't come to its middle: scroll once more instead, past the tab bar.
  s = s.replace(/^( *)(- scrollUntilVisible:.*\n(?:\1  +.*\n)+)/gm, (block, pad) => /Log Out|Pay \\d|edit-withdraw|edit-save|Publish Listing|profile-export|delivery-mark-failed/.test(block) ? block.replace(/^ *centerElement: true\n/m, '') + pad + '- scroll\n' : block);
  // Two results: nothing to scroll, so nothing comes to the middle.
  s = s.replace(/^( *- scrollUntilVisible:\n *element:\n *text: "Bid now"\n) *centerElement: true\n/m, '$1');
  // At the end of the page, below the driver's two addresses.
  s = s.replace('- assertVisible:\n    id: "delivery-mark-failed"\n', '- scrollUntilVisible:\n    element:\n      id: "delivery-mark-failed"\n- scroll\n');
  // A field's title has the same words as the field: the field is the one below it.
  for (const field of ['Your Offer (JOD)', 'Your Bid (JOD)', 'Details (optional)', 'Price (JOD)', 'Phone for the courier', 'Street and building', 'Brand (optional)', 'Model (optional)'])
    s = s.replace(`- tapOn: "${field}"\n`, `- scrollUntilVisible:\n    element: "${field}"\n${field === 'Price (JOD)' ? '- scroll\n' : '    centerElement: true\n'}- tapOn:\n    text: "${field}"\n    below: "${field}"\n`);
  s = s.replace(/^- tapOn: "Place Bid"$/gm, '- scrollUntilVisible:\n    element: "Place Bid"\n    centerElement: true\n- tapOn: "Place Bid"');
  // An iPhone reads a whole card as one text.
  for (const text of ['${output.orderId}', 'You won this auction: pay within 48 hours', 'Dumbbell Set', 'second live message'])
    s = s.replace(/^( *(?:- tapOn|- assertVisible|visible|text): )"?(.*?)"?$/gm, (line, key, value) => value === text ? `${key}"(.*, )?${text}(, .*)?"` : line);
  // The message closes by itself before the slower iPhone taps it.
  s = s.replace(/^- tapOn: "Your bid was placed successfully!"$/gm, '- extendedWaitUntil:\n    notVisible: "Your bid was placed successfully!"\n    timeout: 15000');
  s = s.replace(/^(- tapOn:\n    text: 'Minimum required bid\.\*'\n    index: 1\n)/m, '$1    optional: true\n');
  // Place Bid is further down on the iPhone, and scrolling to it hides the clock that 11 watches.
  s = s.replace('- assertVisible: "Place Bid"', '- assertVisible: "Your Bid (JOD)"');
  // The slower iPhone sees the clock later: with 2 seconds left, 45 more is 47 seconds, not a minute.
  s = s.replace("'.*1m [0-9]+s left.*'", "'.*(1m [0-9]+|0m [3-5][0-9])s left.*'");
  // Buttons under the keyboard.
  s = s.replace(/^- tapOn:\n    id: "(payout-save|problem-submit)"$/gm, '- scrollUntilVisible:\n    element:\n      id: "$1"\n    centerElement: true\n- tapOn:\n    id: "$1"');
  // A frozen moment can lose the tap on EN, and the name of the app itself is "Madmoon Deals" in Arabic too.
  const EN = '- tapOn: "التبديل إلى الإنجليزية"';
  const HOME = '- extendedWaitUntil:\n    visible: "Search for anything..."\n    timeout: ';
  if (f.endsWith('launch.yaml')) s = s.slice(0, s.indexOf(EN)) + EN + '\n' + HOME + '30000\n    optional: true\n- runFlow:\n    when:\n      visible: "التبديل إلى الإنجليزية"\n    commands:\n      ' + EN + '\n' + HOME + '60000\n';
  // When the iPhone falls behind for a moment, React Native can lose letters typed meanwhile (known, iPhone only):
  // type them again, as a person would.
  s = s.replace(/^( *)- inputText: (.+)\n *- pressKey: Enter( #.*)?$/gm, (line, pad, text) =>
    [`- inputText: ${text}`, '- runFlow:', '    when:', `      notVisible: ${text}`, '    commands:', '      - eraseText', `      - inputText: ${text}`, '- pressKey: Enter'].map(l => pad + l).join('\n'));
  s = s.replace('- inputText: ${EMAIL}', '- inputText: ${EMAIL}\n- runFlow:\n    when:\n      notVisible: ${EMAIL}\n    commands:\n      - eraseText\n      - inputText: ${EMAIL}');
  // Number keyboards: the app's own Done button closes them.
  s = s.replace(/^( *)(- inputText: (?:"\d{1,10}"|\$\{output\.pin\})\n *)- hideKeyboard$/gm, '$1$2- tapOn: "Done"');
  // One line of text: the keyboard's own return key closes it.
  s = s.replace(/^( *- inputText: "(?:.* St, .*|JO\d.*|\d{19}|madmoon1234|not-my-password)"\n *)- hideKeyboard$/gm, '$1- pressKey: Enter');
  // The photo is already in the library (ios-flows.yml).
  s = s.replace(/^- addMedia:\n(?: +- .*\n)+/m, '');
  // Maestro can't always close an iPhone's keyboard: not what these flows are about.
  s = s.replace(/^( *)- hideKeyboard$/gm, '$1- hideKeyboard:\n$1    optional: true');
  // The crop tool's own button (its text comes from the app).
  s = s.replace(/^- extendedWaitUntil:\n    visible:\n      id: ".*menu_crop"\n    timeout: 10000\n- tapOn:\n    id: ".*menu_crop"$/m, '- extendedWaitUntil:\n    visible: "Use this"\n    timeout: 15000\n- tapOn: "Use this"');
  // Apple offers to save the password after a log-in, over the app.
  s = s.replace(/^- tapOn: "LOG IN"$/m, '- tapOn: "LOG IN"\n- extendedWaitUntil:\n    visible: "(Save Password.*|Profile & Settings|I accept|My Deliveries|No connection.*)"\n    timeout: 60000\n- runFlow: # the test server took longer than the app waits (15 s)\n    when:\n      visible: "No connection.*"\n    commands:\n      - tapOn: "LOG IN"\n      - extendedWaitUntil:\n          visible: "(Save Password.*|Profile & Settings|I accept|My Deliveries)"\n          timeout: 60000\n- extendedWaitUntil:\n    visible: "Save Password.*"\n    timeout: 25000\n    optional: true\n- tapOn:\n    text: "Not Now"\n    optional: true');
  // And after the password for a bank account.
  s = s.replace(/^(- extendedWaitUntil:\n    visible:\n      id: "payout-(?:current|held)")/gm, '- extendedWaitUntil:\n    visible: "Save Password.*"\n    timeout: 15000\n    optional: true\n- tapOn:\n    text: "Not Now"\n    optional: true\n$1');
  // Apple's share window has no Back: a tap beside it closes it.
  if (f.startsWith('08-')) s = s.replace(/- tapOn: "Back"\n- assertVisible: "Profile & Settings"\s*$/, '- tapOn:\n    point: "50%,10%"\n- extendedWaitUntil:\n    visible:\n      id: "profile-export"\n    timeout: 10000\n- assertVisible: "Profile & Settings"\n');
  // The test tool needs a minute or two to start on GitHub's Macs: the auction ends later (SOON_SECONDS), so wait longer.
  if (f.startsWith('11-')) s = s.replace('timeout: 30000', 'timeout: 170000');
  // Return logs in, as it does for a person: the button is under the keyboard.
  s = s.replace(/^(- inputText: \$\{PASSWORD\}\n)- hideKeyboard(?:|:\n    optional: true)\n- tapOn: "LOG IN"\n/m, '$1- pressKey: Enter\n');
  // Maestro closes an iPhone's keyboard with a short swipe in the middle of the page, which can press what is there.
  // A longer note keeps the keyboard; the page moves up for it. And the chosen reason is still the chosen one.
  s = s.replace(/^(- inputText: "The door hinge is broken"\n)- hideKeyboard(?:|:\n    optional: true)\n/m, '$1- assertVisible:\n    text: "The item has a defect"\n    selected: true\n');
  // The page moves back as the keyboard closes, and the first tap can miss.
  s = s.replace(/^- tapOn: "\+25 JOD"$/gm, '- tapOn: "+25 JOD"\n- runFlow:\n    when:\n      notVisible: "(235|325)"\n    commands:\n      - tapOn: "+25 JOD"');
  // A tap while the phone is frozen gets lost: once more, if the page is still the same.
  s = s.replace(/^- tapOn: "Profile"\n- tapOn: "Sign In"$/m, '- tapOn: "Profile"\n- runFlow:\n    when:\n      notVisible: "Sign In"\n    commands:\n      - tapOn: "Profile"\n- tapOn: "Sign In"');
  s = s.replace(/^- tapOn: "Galaxy S24 Ultra"$/m, '- tapOn: "Galaxy S24 Ultra"\n- runFlow:\n    when:\n      visible: "Use .s24 ultra."\n    commands:\n      - tapOn: "Galaxy S24 Ultra"');
  if (f.endsWith('pick-first-photo.yaml')) s = PICK;
  fs.writeFileSync(`${to}/${f}`, s);
}
console.log(files.length + ' flows written for iPhone');
