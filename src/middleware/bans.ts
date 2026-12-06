import { error } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { authIsSetUp } from '#lib/server/data/dataDir.ts';
import { ConfigLocalJson, getLocalConfig } from '#lib/server/data/localConfig.ts';
import { getIpFromRequest } from '#lib/server/request.ts';

const banMiddleware: Handle = async (req) => {
  if (// Allow all requests if server isn't set up
    !await authIsSetUp() // Allow all requests to debug endpoints
    || req.event.url.pathname.startsWith('/api/debug')
  ) {
    return req.resolve(req.event);
  }
  let config: ConfigLocalJson;
  try {
    config = await getLocalConfig();
  } catch (e) {
    console.error('Error in ban middleware!');
    console.error(e);
    return req.resolve(req.event);
  }
  const ip = await getIpFromRequest(req.event);
  if (config.bannedIps.includes(ip)) {
    error(403, 'This IP address is banned');
  }
  const userAgent = req.event.request.headers.get('User-Agent');
  if (!userAgent) {
    error(403, 'Please set a User-Agent header identifying your application.');
  }
  for (const regex of config.bannedUserAgents) {
    if (RegExp(regex).test(userAgent)) {
      error(403, 'Your User-Agent is banned');
    }
  }
  // They are fine, let them access the site
  return req.resolve(req.event);
};

export default banMiddleware;
