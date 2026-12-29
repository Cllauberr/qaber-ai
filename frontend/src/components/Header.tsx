export function Header() {
  return (
    <header className="hero">
      <div className="hero-stripes" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </div>
      <div className="wrap hero-inner">
        <p className="brand">
          <img src="/favicon.svg" alt="" width="36" height="36" />
          QAber.ai
        </p>
        <h1>
          <span>Cole a história.</span> <strong>Saia com os testes.</strong>
        </h1>
      </div>
    </header>
  );
}
