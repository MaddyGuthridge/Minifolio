import { dev } from '$app/env';
import { error, json } from '@sveltejs/kit';
import { styleText } from 'node:util';

export async function POST({ request }: import('./$types').RequestEvent) {
  if (!dev) error(404);
  const { text } = await request.json();
  console.log(styleText(['bgMagenta', 'bold', 'gray'], ' ECHO '), text);

  return json({ text }, { status: 200 });
}
