import { useEffect, useState } from 'react';
import { Icon } from '../icons';
import { useLang } from '../i18n';

type Op = '+' | '−' | '×' | '÷';

const toNumber = (text: string): number => Number(text.replace(/\u00a0/g, '').replace(',', '.')) || 0;

const toText = (value: number): string => {
  if (!Number.isFinite(value)) return 'Xato';
  const clean = Number(value.toPrecision(12));
  return String(clean).replace('.', ',');
};

/** 12345,6 → "12 345,6" */
const format = (text: string): string => {
  const [whole, decimal] = text.split(',');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
  return decimal === undefined ? grouped : `${grouped},${decimal}`;
};

const apply = (a: number, b: number, op: Op): number => {
  if (op === '+') return a + b;
  if (op === '−') return a - b;
  if (op === '×') return a * b;
  return b === 0 ? NaN : a / b;
};

export default function QuickCalc() {
  const { t } = useLang();

  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [op, setOp] = useState<Op | null>(null);
  const [overwrite, setOverwrite] = useState(true);
  const [memory, setMemory] = useState(0);

  const digit = (d: string) => {
    setDisplay((prev) => {
      if (overwrite) return d;
      if (prev.replace(/[^0-9]/g, '').length >= 15) return prev;
      return prev === '0' ? d : prev + d;
    });
    setOverwrite(false);
  };

  const comma = () => {
    setDisplay((prev) => (overwrite ? '0,' : prev.includes(',') ? prev : `${prev},`));
    setOverwrite(false);
  };

  const chooseOp = (next: Op) => {
    const current = toNumber(display);
    if (stored !== null && op && !overwrite) {
      const result = apply(stored, current, op);
      setDisplay(toText(result));
      setStored(Number.isFinite(result) ? result : null);
    } else {
      setStored(current);
    }
    setOp(next);
    setOverwrite(true);
  };

  const equals = () => {
    if (stored === null || !op) return;
    const result = apply(stored, toNumber(display), op);
    setDisplay(toText(result));
    setStored(null);
    setOp(null);
    setOverwrite(true);
  };

  const clearAll = () => {
    setDisplay('0');
    setStored(null);
    setOp(null);
    setOverwrite(true);
  };

  const clearEntry = () => {
    setDisplay('0');
    setOverwrite(true);
  };

  const backspace = () => {
    if (overwrite) return;
    setDisplay((prev) => {
      const next = prev.slice(0, -1);
      return next === '' || next === '-' ? '0' : next;
    });
  };

  const negate = () => {
    setDisplay((prev) => (prev.startsWith('-') ? prev.slice(1) : prev === '0' ? prev : `-${prev}`));
  };

  const percent = () => {
    setDisplay(toText(toNumber(display) / 100));
    setOverwrite(true);
  };

  const reciprocal = () => {
    const value = toNumber(display);
    setDisplay(toText(value === 0 ? NaN : 1 / value));
    setOverwrite(true);
  };

  const square = () => {
    const value = toNumber(display);
    setDisplay(toText(value * value));
    setOverwrite(true);
  };

  const sqrt = () => {
    const value = toNumber(display);
    setDisplay(toText(value < 0 ? NaN : Math.sqrt(value)));
    setOverwrite(true);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key;
      if (/^[0-9]$/.test(key)) {
        digit(key);
      } else if (key === ',' || key === '.') {
        comma();
      } else if (key === '+') {
        chooseOp('+');
      } else if (key === '-') {
        chooseOp('−');
      } else if (key === '*' || key === 'x') {
        chooseOp('×');
      } else if (key === '/') {
        chooseOp('÷');
      } else if (key === 'Enter' || key === '=') {
        equals();
      } else if (key === 'Backspace') {
        backspace();
      } else if (key === 'Escape' || key === 'Delete') {
        clearAll();
      } else if (key === '%') {
        percent();
      } else {
        return;
      }
      event.preventDefault();
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const memoryKey = (label: string, onPress: () => void) => (
    <button type="button" className="qc-key qc-key--mem" onClick={onPress}>
      {label}
    </button>
  );

  return (
    <section className="quickcalc" aria-label={t('quick.title')}>
      <div className="quickcalc__card">
        <div className="quickcalc__head">
          <div>
            <h1 className="quickcalc__title">
              <Icon name="sliders" size={18} />
              {t('quick.title')}
            </h1>
            <p className="quickcalc__sub">{t('quick.subtitle')}</p>
          </div>
          {memory !== 0 && <span className="quickcalc__mem">M</span>}
        </div>

        <div className="qc-display" aria-live="polite">
          <span className="qc-display__expr">
            {stored !== null && op ? `${format(toText(stored))} ${op}` : '\u00a0'}
          </span>
          <span className="qc-display__value">{format(display)}</span>
        </div>

        <div className="qc-grid qc-grid--mem">
          {memoryKey('MC', () => setMemory(0))}
          {memoryKey('MR', () => {
            setDisplay(toText(memory));
            setOverwrite(true);
          })}
          {memoryKey('M+', () => setMemory((value) => value + toNumber(display)))}
          {memoryKey('M−', () => setMemory((value) => value - toNumber(display)))}
          {memoryKey('MS', () => setMemory(toNumber(display)))}
        </div>

        <div className="qc-grid">
          <button type="button" className="qc-key qc-key--fn" onClick={percent}>%</button>
          <button type="button" className="qc-key qc-key--fn" onClick={clearEntry}>CE</button>
          <button type="button" className="qc-key qc-key--fn" onClick={clearAll}>C</button>
          <button type="button" className="qc-key qc-key--fn" onClick={backspace} aria-label="Backspace">
            ⌫
          </button>

          <button type="button" className="qc-key qc-key--fn" onClick={reciprocal}>1/x</button>
          <button type="button" className="qc-key qc-key--fn" onClick={square}>x²</button>
          <button type="button" className="qc-key qc-key--fn" onClick={sqrt}>√x</button>
          <button type="button" className="qc-key qc-key--op" onClick={() => chooseOp('÷')}>÷</button>

          <button type="button" className="qc-key" onClick={() => digit('7')}>7</button>
          <button type="button" className="qc-key" onClick={() => digit('8')}>8</button>
          <button type="button" className="qc-key" onClick={() => digit('9')}>9</button>
          <button type="button" className="qc-key qc-key--op" onClick={() => chooseOp('×')}>×</button>

          <button type="button" className="qc-key" onClick={() => digit('4')}>4</button>
          <button type="button" className="qc-key" onClick={() => digit('5')}>5</button>
          <button type="button" className="qc-key" onClick={() => digit('6')}>6</button>
          <button type="button" className="qc-key qc-key--op" onClick={() => chooseOp('−')}>−</button>

          <button type="button" className="qc-key" onClick={() => digit('1')}>1</button>
          <button type="button" className="qc-key" onClick={() => digit('2')}>2</button>
          <button type="button" className="qc-key" onClick={() => digit('3')}>3</button>
          <button type="button" className="qc-key qc-key--op" onClick={() => chooseOp('+')}>+</button>

          <button type="button" className="qc-key qc-key--fn" onClick={negate}>+/−</button>
          <button type="button" className="qc-key" onClick={() => digit('0')}>0</button>
          <button type="button" className="qc-key" onClick={comma}>,</button>
          <button type="button" className="qc-key qc-key--eq" onClick={equals}>=</button>
        </div>
      </div>

      <p className="quickcalc__hint">
        {t('quick.hint')}
        <a href="#kalkulyator">{t('quick.priceLink')}</a>
      </p>
    </section>
  );
}
