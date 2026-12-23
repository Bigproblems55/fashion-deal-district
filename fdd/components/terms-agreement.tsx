export default function TermsAgreement() {
  return (
    <div className="my-4 flex items-start gap-2 text-sm leading-5">
      <input id="terms" name="terms" type="checkbox" value="accepted" required
        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary" />
      <label htmlFor="terms">
        I agree to the{' '}
        <a className="font-medium underline underline-offset-2" href="/pdfs/legal/terms-and-conditions.pdf"
          target="_blank" rel="noopener noreferrer">Terms and Conditions</a>.
      </label>
    </div>
  );
}
