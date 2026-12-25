import type { Handle } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import Spinnies from 'spinnies';
import { styleText } from 'node:util';

let spinners: Spinnies | undefined;

let requestCount = 0;

type TextStyler = (text: string) => string;

/** Colorize request method for pretty-printing */
function colorRequestMethod(method: string): string {
  const mapping: Record<string, TextStyler> = {
    get: text => styleText('blue', text),
    post: text => styleText('green', text),
    put: text => styleText('yellow', text),
    delete: text => styleText('red', text),
  };

  return mapping[method.toLowerCase()](method) ?? method;
}

/** Format time to handle request, given a start time */
function formatDuration(start: number, end: number) {
  const duration = end - start;
  let color: TextStyler;
  if (duration < 10) {
    color = text => styleText('gray', text);
  } else if (duration < 50) {
    color = text => styleText('white', text);
  } else if (duration < 100) {
    color = text => styleText('green', text);
  } else if (duration < 500) {
    color = text => styleText('blue', text);
  } else if (duration < 1000) {
    color = text => styleText('yellow', text);
  } else {
    color = text => styleText('red', text);
  }

  return color(`(${duration}ms)`);
}

/** Colorize status code */
function colorStatus(code: number): string {
  if (code < 300) {
    return styleText('green', `${code}`);
  } else if (code < 400) {
    return styleText('blue', `${code}`);
  } else if (code < 500) {
    return styleText('yellow', `${code}`);
  } else {
    return styleText('red', `${code}`);
  }
}

function formatPartialRequest(startTime: number, method: string, path: string): string {
  return [
    styleText('gray', `${new Date(startTime).toISOString()}`),
    colorRequestMethod(method),
    styleText('magenta', path),
  ].join(' ');
}

function formatCompletedRequest(startTime: number, method: string, path: string, status: number): string {
  return [
    styleText('gray', `${new Date(startTime).toISOString()}`),
    colorRequestMethod(method),
    styleText('magenta', path),
    formatDuration(startTime, Date.now()),
    colorStatus(status),
  ].join(' ');
}

/**
 * Logging middleware to display incoming requests
 *
 * Shows in the format:
 *
 *     2022-10-01T14:48:00.000Z GET / (23ms) 200
 *
 * Adapted from: https://www.reddit.com/r/sveltejs/comments/xtbkpb
 */
export const devLogger: Handle = async (req) => {
  // Only use spinners if connected to a tty to avoid creating a needlessly
  // long log file
  const isTty = process.stdout.isTTY;
  spinners ??= new Spinnies();

  const requestId = `${requestCount++}`;
  const requestStartTime = Date.now();

  if (isTty) {
    spinners.add(requestId, {
      text: formatPartialRequest(requestStartTime, req.event.request.method, req.event.url.pathname),
    });
  }

  const response = await req.resolve(req.event);

  const responseString = formatCompletedRequest(requestStartTime, req.event.request.method, req.event.url.pathname, response.status);

  if (isTty) {
    if (response.status < 500) {
      spinners.succeed(requestId, { text: responseString });
    } else {
      spinners.fail(requestId, { text: responseString });
    }
  } else {
    console.log(responseString);
  }
  return response;
};

export const productionLogger: Handle = async (req) => {
  const requestStartTime = Date.now();
  const response = await req.resolve(req.event);
  const responseString = [
    new Date(requestStartTime).toISOString(),
    req.event.request.method,
    `${req.event.url.pathname}:`,
    response.status,
    `(${Date.now() - requestStartTime} ms)`,
  ].join(' ');
  console.log(responseString);
  return response;
};

export default function logger() {
  return dev ? devLogger : productionLogger;
}
