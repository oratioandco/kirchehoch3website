// The editor writes name, private mail address and the clock of the phone into every save. The store knows better who is signed in and what time it
// is: without these lines it puts in the account, with an address that leads nowhere. The door (umzug/server/tuer.mjs) refuses any other name.

export function unsigned(url, options, server) {
  if (options?.method !== 'POST' || typeof options.body !== 'string' || !String(url).startsWith(`${server}/api/v1/repos/`) || !/\/contents(?:\?|$)/.test(String(url))) return options;
  try {
    const { author, committer, dates, ...rest } = JSON.parse(options.body);
    return { ...options, body: JSON.stringify(rest) };
  } catch { return options; }
}

export function saveUnsigned(server) {
  const send = window.fetch.bind(window);
  window.fetch = (url, options) => send(url, unsigned(url, options, server));
}
