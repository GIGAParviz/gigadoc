import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const templatePath = new URL('../assets/architecture-viewer.html', import.meta.url);
const statuses = ['confirmed', 'inferred', 'proposed'];
const idPattern = /^[a-z][a-z0-9-]*$/;

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

function object(value, field) {
  requireThat(value && typeof value === 'object' && !Array.isArray(value), field + ' must be an object');
  return value;
}

function text(value, field) {
  requireThat(typeof value === 'string' && value.trim().length > 0, field + ' must be nonempty text');
  return value.trim();
}

function optionalText(value, field) {
  return value === undefined ? undefined : text(value, field);
}

function id(value, field) {
  const result = text(value, field);
  requireThat(idPattern.test(result), field + ' must be a lower-case identifier');
  return result;
}

function list(value, field, normalize) {
  requireThat(Array.isArray(value), field + ' must be an array');
  return value.map((item, index) => normalize(object(item, field + '[' + index + ']'), field + '[' + index + ']'));
}

function declaredIds(items, field) {
  const ids = new Set();
  for (const item of items) {
    requireThat(!ids.has(item.id), field + ' has duplicate id ' + item.id);
    ids.add(item.id);
  }
  return ids;
}

function source(item, field) {
  const path = text(item.path, field + '.path');
  const parts = path.split('/');
  requireThat(!/[\\:\u0000-\u001f]/.test(path) && parts.every((part) => part && part !== '.' && part !== '..'),
    field + '.path must be a repository-relative file with forward slashes');
  const line = item.line;
  requireThat(line === undefined || (Number.isSafeInteger(line) && line > 0), field + '.line must be a positive integer');
  return { path, line, note: optionalText(item.note, field + '.note') };
}

function grounding(item, field) {
  requireThat(statuses.includes(item.status), field + '.status must be confirmed, inferred, or proposed');
  const evidence = list(item.evidence ?? [], field + '.evidence', source);
  requireThat(item.status !== 'confirmed' || evidence.length > 0, field + ' needs evidence to be confirmed');
  return { status: item.status, evidence };
}

function normalizeModel(input) {
  const model = object(input, 'Model');
  requireThat(model.schemaVersion === 1, 'schemaVersion must be 1');
  const groups = list(model.groups, 'groups', (item, field) => ({
    id: id(item.id, field + '.id'), title: text(item.title, field + '.title'),
  }));
  const groupIds = declaredIds(groups, 'groups');
  const components = list(model.components, 'components', (item, field) => {
    requireThat(groupIds.has(item.group), field + '.group is not declared');
    return {
      id: id(item.id, field + '.id'), group: item.group,
      title: text(item.title, field + '.title'), summary: optionalText(item.summary, field + '.summary'),
      ...grounding(item, field),
    };
  });
  requireThat(components.length > 0, 'components must contain at least one item');
  const componentIds = declaredIds(components, 'components');
  const connections = list(model.connections, 'connections', (item, field) => {
    requireThat(componentIds.has(item.from) && componentIds.has(item.to), field + ' has an undeclared endpoint');
    return {
      from: item.from, to: item.to, label: text(item.label, field + '.label'),
      summary: optionalText(item.summary, field + '.summary'), ...grounding(item, field),
    };
  });
  return {
    schemaVersion: 1, title: text(model.title, 'title'),
    summary: optionalText(model.summary, 'summary'), revision: optionalText(model.revision, 'revision'),
    groups, components, connections,
  };
}

async function readModel(file) {
  const content = await readFile(file, 'utf8');
  return normalizeModel(JSON.parse(content.replace(/^\uFEFF/, '')));
}

function render(template, model, live = false) {
  const data = JSON.stringify({ model, live }).replaceAll('<', '\\u003c');
  return template.replace('__GIGADOC_ARCHITECTURE_DATA__', () => data);
}

function serve(file, template, initialModel) {
  let model = initialModel;
  const server = createServer(async (request, response) => {
    const send = (status, contentType, body) => {
      response.writeHead(status, {
        'content-type': contentType + '; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      });
      response.end(body);
    };

    if (request.headers.host !== '127.0.0.1:' + server.address().port) {
      send(421, 'text/plain', 'Use the loopback URL printed by GIGaDoc.');
    } else if (request.method !== 'GET') {
      send(405, 'text/plain', 'This viewer accepts GET requests.');
    } else if (request.url === '/') {
      send(200, 'text/html', render(template, model, true));
    } else if (request.url === '/model') {
      try {
        model = await readModel(file);
        send(200, 'application/json', JSON.stringify(model));
      } catch {
        send(422, 'text/plain', 'The updated model could not be loaded.');
      }
    } else {
      send(404, 'text/plain', 'Not found.');
    }
  });
  server.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.listen(0, '127.0.0.1', () => {
    console.log('http://127.0.0.1:' + server.address().port + '/');
  });
}

try {
  const [mode, file, output, ...extra] = process.argv.slice(2);
  if (!file || extra.length || !((mode === 'render' && output?.toLowerCase().endsWith('.html')) ||
      (mode === 'serve' && output === undefined))) {
    throw new Error('Usage: architecture.mjs render <model.json> <output.html> | serve <model.json>');
  }

  const [model, template] = await Promise.all([readModel(file), readFile(templatePath, 'utf8')]);
  if (mode === 'render') {
    await writeFile(output, render(template, model), { flag: 'wx' });
    console.log('Rendered ' + model.components.length + ' components and ' + model.connections.length + ' connections to ' + output);
  } else {
    serve(file, template, model);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
