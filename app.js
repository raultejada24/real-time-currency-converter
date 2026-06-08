const currencies = [
  { code: 'AUD', name: 'Australian Dollar' },
  { code: 'BRL', name: 'Brazilian Real' },
  { code: 'CAD', name: 'Canadian Dollar' },
  { code: 'CHF', name: 'Swiss Franc' },
  { code: 'CNY', name: 'Chinese Yuan' },
  { code: 'CZK', name: 'Czech Koruna' },
  { code: 'DKK', name: 'Danish Krone' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British Pound' },
  { code: 'INR', name: 'Indian Rupee' },
  { code: 'JPY', name: 'Japanese Yen' },
  { code: 'MXN', name: 'Mexican Peso' },
  { code: 'NOK', name: 'Norwegian Krone' },
  { code: 'SEK', name: 'Swedish Krona' },
  { code: 'USD', name: 'US Dollar' },
];

const converterForm = document.querySelector('#converter-form');
const amountInput = document.querySelector('#amount');
const amountCode = document.querySelector('#amount-code');
const fromCurrency = document.querySelector('#from-currency');
const toCurrency = document.querySelector('#to-currency');
const swapButton = document.querySelector('#swap-button');
const convertButton = document.querySelector('#convert-button');
const resultAmount = document.querySelector('#result-amount');
const resultCode = document.querySelector('#result-code');
const rateText = document.querySelector('#rate-text');
const rateDate = document.querySelector('#rate-date');
const errorMessage = document.querySelector('#error-message');
const quickAmountButtons = document.querySelectorAll('[data-amount]');

function populateCurrencySelect(select, selectedCode) {
  currencies.forEach((currency) => {
    const option = document.createElement('option');
    option.value = currency.code;
    option.textContent = `${currency.code} - ${currency.name}`;
    option.selected = currency.code === selectedCode;
    select.appendChild(option);
  });
}

function formatNumber(value, maximumFractionDigits = 2) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(value);
}

function setLoading(isLoading) {
  convertButton.disabled = isLoading;
  convertButton.querySelector('span:first-child').textContent = isLoading
    ? 'Getting rate...'
    : 'Convert now';
}

function showError(message) {
  errorMessage.textContent = message;
}

async function getExchangeRate(from, to) {
  const response = await fetch(
    `/api/rate?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? 'Could not load the exchange rate.');
  }

  return data;
}

async function convertCurrency() {
  const amount = Number.parseFloat(amountInput.value);
  const from = fromCurrency.value;
  const to = toCurrency.value;

  showError('');

  if (!Number.isFinite(amount) || amount <= 0) {
    showError('Enter an amount greater than zero.');
    amountInput.focus();
    return;
  }

  if (amount > 1_000_000_000_000) {
    showError('The amount is too large.');
    amountInput.focus();
    return;
  }

  setLoading(true);
  rateText.textContent = 'Fetching the latest rate...';
  rateDate.textContent = '--';

  try {
    const data = await getExchangeRate(from, to);
    const convertedAmount = amount * data.rate;

    resultAmount.textContent = formatNumber(convertedAmount);
    resultCode.textContent = to;
    rateText.textContent = `1 ${from} = ${formatNumber(data.rate, 6)} ${to}`;
    rateDate.textContent = `Updated ${data.date}`;
  } catch (error) {
    showError(error.message);
    rateText.textContent = 'Rate unavailable';
  } finally {
    setLoading(false);
  }
}

converterForm.addEventListener('submit', (event) => {
  event.preventDefault();
  convertCurrency();
});

fromCurrency.addEventListener('change', () => {
  amountCode.textContent = fromCurrency.value;
  convertCurrency();
});

toCurrency.addEventListener('change', convertCurrency);

swapButton.addEventListener('click', () => {
  const previousFrom = fromCurrency.value;
  fromCurrency.value = toCurrency.value;
  toCurrency.value = previousFrom;
  amountCode.textContent = fromCurrency.value;
  convertCurrency();
});

quickAmountButtons.forEach((button) => {
  button.addEventListener('click', () => {
    amountInput.value = button.dataset.amount;
    convertCurrency();
  });
});

populateCurrencySelect(fromCurrency, 'EUR');
populateCurrencySelect(toCurrency, 'USD');
convertCurrency();
