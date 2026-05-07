const toggle = document.getElementById('toggle');
const status = document.getElementById('status');

function updateUI(xbvDisabled) {
  toggle.checked = !xbvDisabled;
  status.textContent = xbvDisabled ? 'Disabled' : 'Enabled';
  status.className = 'status' + (xbvDisabled ? '' : ' on');
}

chrome.storage.local.get('xbvDisabled', (result) => {
  if (chrome.runtime.lastError) {
    updateUI(false);
    return;
  }
  updateUI(result.xbvDisabled || false);
});

toggle.addEventListener('change', () => {
  const xbvDisabled = !toggle.checked;
  chrome.storage.local.set({ xbvDisabled }, () => {
    if (chrome.runtime.lastError) {
      toggle.checked = !xbvDisabled;
      return;
    }
    status.textContent = xbvDisabled ? 'Disabled' : 'Enabled';
    status.className = 'status' + (xbvDisabled ? '' : ' on');
  });
});
