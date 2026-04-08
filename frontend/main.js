import {
  TransactionBuilder,
  Networks,
  Asset,
  Operation,
  Memo,
  Horizon,
  rpc,
  Contract,
  nativeToScVal,
  Account,
  scValToNative,
  Address
} from '@stellar/stellar-sdk';
import {
  isConnected,
  setAllowed,
  getAddress,
  signTransaction
} from '@stellar/freighter-api';

const server = new Horizon.Server('https://horizon-testnet.stellar.org');
const rpcServer = new rpc.Server('https://soroban-testnet.stellar.org');
// Note: This ID should be updated after deploying the new contract version
const CONTRACT_ID = 'CBZIEKALK5RSCBXRSTP4Q53LMCCIVM6HLUA77LXXXECPJ2YPO3BIYYMQ';

// UI Elements
const connectBtn = document.getElementById('connectBtn');
const sendBtn = document.getElementById('sendBtn');
const recipientInput = document.getElementById('recipient');
const amountInput = document.getElementById('amount');
const messageInput = document.getElementById('message');
const charLen = document.getElementById('charLen');
const statusSection = document.getElementById('statusSection');
const displayMessage = document.getElementById('displayMessage');
const txHashLink = document.getElementById('txHashLink');
const charCountSpan = document.getElementById('charLen');
const historyList = document.getElementById('historyList');
const feedbackBanner = document.getElementById('feedbackBanner');

let userPublicKey = '';
let memoHistory = [];

async function renderHistory() {
  // Let's try to load history from the contract first
  try {
    const memochainContract = new Contract(CONTRACT_ID);
    const tx = new TransactionBuilder(
      new Account('GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', '0'),
      {
        fee: '100',
        networkPassphrase: Networks.TESTNET
      } // Dummy account just for simulation
    )
      .addOperation(memochainContract.call('get_history'))
      .setTimeout(30)
      .build();

    const simResponse = await rpcServer.simulateTransaction(tx);
    if (simResponse && simResponse.result && simResponse.result.retval) {
      const nativeData = scValToNative(simResponse.result.retval);
      if (Array.isArray(nativeData)) {
        memoHistory = nativeData;
      }
    }
  } catch (err) {
    console.error("Could not fetch history from chain, using local state", err);
  }

  if (!memoHistory || memoHistory.length === 0) {
    historyList.innerHTML = '<p>No messages sent yet.</p>';
    return;
  }

  historyList.innerHTML = memoHistory.map((item, index) => {
    let amount = item.amount;
    let message = item.message;
    let recipient = item.recipient || 'N/A';
    return `
    <div class="history-item">
      <strong>#${index + 1}</strong>
      <span>To: ${recipient.slice(0, 8)}...</span>
      <span>Amount: ${amount} XLM</span>
      <em>"${message}"</em>
    </div>
  `}).join('');
}

// Render history on load
renderHistory();

// -- Wallet Logic --

async function connectWallet() {
  try {
    const result = await isConnected();
    if (!result || !result.isConnected) {
      alert('Please install or enable Freighter wallet extension!');
      window.open('https://www.freighter.app/', '_blank');
      return;
    }

    // Request permissions
    await setAllowed();

    // Get user address
    const addressResult = await getAddress();

    if (addressResult && addressResult.address) {
      userPublicKey = addressResult.address;
      connectBtn.innerText = `${userPublicKey.slice(0, 4)}...${userPublicKey.slice(-4)}`;
      connectBtn.classList.remove('btn-secondary');
      connectBtn.classList.add('btn-success');
      sendBtn.disabled = false;
      console.log('Connected:', userPublicKey);
    } else {
      alert('Could not read wallet address. Please make sure Freighter is unlocked and allowed.');
    }
  } catch (err) {
    console.error('Wallet connection failed:', err);
    alert('Failed to connect wallet: ' + (err.message || 'Unknown error'));
  }
}

// -- Transaction Logic --

async function sendMessage() {
  const recipient = recipientInput.value.trim();
  const message = messageInput.value.trim();
  const amount = amountInput.value.trim() || '1';

  if (!userPublicKey) {
    showFeedback('Please connect your wallet first.', 'error');
    alert('Please connect your wallet first.');
    return;
  }

  if (!recipient || !message || Number(amount) <= 0) {
    showFeedback('Please provide a valid recipient, positive amount, and a message.', 'error');
    alert('Please provide a valid recipient, positive amount, and a message.');
    return;
  }

  setLoading(true);

  try {
    // STEP 1: Payment transaction (single operation).
    const paymentAccount = await server.loadAccount(userPublicKey);
    const paymentTx = new TransactionBuilder(paymentAccount, {
      fee: '100',
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: recipient,
          asset: Asset.native(),
          amount,
        }),
      )
      .setTimeout(30)
      .build();

    const signedPaymentXdr = await signWithFreighter(paymentTx.toXDR());
    const signedPaymentTx = TransactionBuilder.fromXDR(signedPaymentXdr, Networks.TESTNET);
    const paymentResult = await server.submitTransaction(signedPaymentTx);

    if (!paymentResult || !paymentResult.hash) {
      throw new Error('Payment submission failed.');
    }

    // STEP 2: Contract transaction (single operation).
    let contractSend;
    try {
      contractSend = await submitSaveMessageTx(message, amount, recipient, true);
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      if (details.includes('MismatchingParameterLen') || details.includes('UnexpectedSize')) {
        contractSend = await submitSaveMessageTx(message, amount, recipient, false);
      } else {
        throw err;
      }
    }

    console.log('Payment and contract transactions sent successfully!', paymentResult.hash, contractSend.hash);
    showStatus(message, contractSend.hash);
    showFeedback('Message sent successfully.', 'success');

    // Refresh history
    await renderHistory();
  } catch (err) {
    console.error('Transaction failed:', err);
    showFeedback('Transaction failed: ' + (err.message || 'Unknown error'), 'error');
    alert('Transaction failed: ' + (err.message || 'Unknown error'));
  } finally {
    setLoading(false);
  }
}

async function submitSaveMessageTx(message, amount, recipient, includeRecipientArg) {
  const contractAccount = await server.loadAccount(userPublicKey);
  const memochainContract = new Contract(CONTRACT_ID);

  const args = [
    nativeToScVal(message, { type: 'string' }),
    nativeToScVal(Math.floor(Number(amount)), { type: 'u32' }),
  ];

  if (includeRecipientArg) {
    args.push(nativeToScVal(recipient, { type: 'string' }));
  }

  const contractTx = new TransactionBuilder(contractAccount, {
    fee: '1000',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(memochainContract.call('save_message', ...args))
    .setTimeout(30)
    .build();

  const preparedContractTx = await rpcServer.prepareTransaction(contractTx);
  const contractXdrToSign =
    typeof preparedContractTx.toXDR === 'function'
      ? preparedContractTx.toXDR()
      : preparedContractTx;

  const signedContractXdr = await signWithFreighter(contractXdrToSign);
  const signedContractTx = TransactionBuilder.fromXDR(signedContractXdr, Networks.TESTNET);

  const contractSend = await rpcServer.sendTransaction(signedContractTx);
  if (contractSend.status === 'ERROR') {
    throw new Error(
      contractSend.errorResult
        ? contractSend.errorResult.toString()
        : 'Contract transaction submission failed on Soroban RPC.',
    );
  }

  let statusResponse = await rpcServer.getTransaction(contractSend.hash);
  while (statusResponse.status === 'NOT_FOUND' || statusResponse.status === 'PENDING') {
    await new Promise(resolve => setTimeout(resolve, 2000));
    statusResponse = await rpcServer.getTransaction(contractSend.hash);
  }

  if (statusResponse.status === 'FAILED') {
    throw new Error('Contract transaction failed on ledger.');
  }

  return contractSend;
}

async function signWithFreighter(txXdr) {
  const signed = await signTransaction(txXdr, {
    networkPassphrase: Networks.TESTNET,
    address: userPublicKey,
  });

  if (signed?.error) {
    throw new Error(signed.error || 'Transaction signing was rejected.');
  }

  const signedXdr = signed?.signedTxXdr || signed?.signedTx;
  if (!signedXdr) {
    throw new Error('Transaction signing was rejected or failed.');
  }

  return signedXdr;
}

// -- UI Helpers --

function setLoading(isLoading) {
  const loader = sendBtn.querySelector('.loader');
  const btnText = sendBtn.querySelector('.btn-text');

  if (isLoading) {
    loader.classList.remove('hidden');
    btnText.innerText = 'Sending...';
    sendBtn.disabled = true;
  } else {
    loader.classList.add('hidden');
    btnText.innerText = 'Send Message';
    sendBtn.disabled = false;
  }
}

function showStatus(msg, hash) {
  statusSection.classList.remove('hidden');
  displayMessage.innerText = msg;
  txHashLink.innerText = hash;
  txHashLink.href = `https://stellar.expert/explorer/testnet/tx/${hash}`;

  // Smooth scroll to status
  statusSection.scrollIntoView({ behavior: 'smooth' });
}

function showFeedback(message, type) {
  if (!feedbackBanner) return;

  feedbackBanner.classList.remove('hidden', 'success', 'error');
  feedbackBanner.classList.add(type === 'success' ? 'success' : 'error');
  feedbackBanner.innerText = message;
}

// -- Event Listeners --

connectBtn.addEventListener('click', connectWallet);
sendBtn.addEventListener('click', sendMessage);

messageInput.addEventListener('input', (e) => {
  const len = e.target.value.length;
  charCountSpan.innerText = len;
  if (len > 28) {
    charCountSpan.style.color = 'var(--error)';
  } else {
    charCountSpan.style.color = 'inherit';
  }
});
