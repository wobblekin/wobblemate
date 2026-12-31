// Talks to the Wobblemate app on this computer, and to nobody else. It never says which page you are on.
const APP = 'http://127.0.0.1:47632';

async function ask(path) {
  try {
    const answer = await fetch(APP + path, { headers: { 'X-Wobblemate': '1' }, cache: 'no-store', signal: AbortSignal.timeout(1500) });
    return answer.ok ? await answer.json() : { left: 0 };
  } catch {
    return { left: 0 }; // the app is closed, so nothing is covered
  }
}
chrome.runtime.onMessage.addListener((message, sender, answer) => {
  if (message.close) return void chrome.tabs.remove(sender.tab.id);
  void ask(message.caught ? `/caught?${message.caught}` : '/focus').then(answer);
  return true; // the answer comes later
});

// The app shows whether its helper is there
const hello = () => ask('/focus');
chrome.runtime.onInstalled.addListener(hello);
chrome.runtime.onStartup.addListener(hello);
chrome.alarms.get('hello', (there) => there || chrome.alarms.create('hello', { periodInMinutes: 1 }));
chrome.alarms.onAlarm.addListener(hello);
