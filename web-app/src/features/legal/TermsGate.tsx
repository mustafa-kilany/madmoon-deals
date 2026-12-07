// The new-terms prompt's place in the frame (W4.5 builds it): a signed-in customer whose termsVersion
// isn't LEGAL_VERSION gets a window that blocks the site until they accept or log out. Mounted once by
// routes/lang.tsx, after the side menu. Until W4.5, it draws nothing.
export function TermsGate() {
  return null;
}
