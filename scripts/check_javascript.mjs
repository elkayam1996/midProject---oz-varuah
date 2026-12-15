// Read one JSON payload and check its JavaScript syntax and entry point with Acorn.
import { readFileSync } from 'node:fs';
import { parse } from 'acorn';

/** Recognize one direct call to an allowed context method with the exact literal arguments. */
function isOperation(statement, name, values) {
  if (statement?.type !== 'ExpressionStatement') return false;
  const call = statement.expression;
  if (call.type !== 'CallExpression' || call.optional || call.arguments.length !== values.length) return false;
  const method = call.callee;
  return method.type === 'MemberExpression' && !method.computed && !method.optional
    && method.object.type === 'Identifier' && method.object.name === 'context'
    && method.property.type === 'Identifier' && method.property.name === name
    && call.arguments.every((argument, index) => argument.type === 'Literal' && argument.value === values[index]);
}

/** Return findings for a JavaScript string without loading or evaluating it. */
function checkJavaScript(code, factor, wrap) {
  let program;
  try {
    program = parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const { line, column } = error.loc;
    return [`JavaScript syntax error on line ${line}, column ${column + 1}.`];
  }

  const [entry] = program.body;
  if (
    program.body.length !== 1 ||
    entry.type !== 'FunctionDeclaration' ||
    entry.id.name !== 'applyAdaptation' ||
    !entry.async ||
    entry.generator ||
    entry.params.length !== 1 ||
    entry.params[0].type !== 'Identifier' ||
    entry.params[0].name !== 'context'
  ) {
    return ['Use only one declaration: async function applyAdaptation(context) { ... }.'];
  }
  if (typeof factor === 'number') {
    const operations = entry.body.body;
    if (operations.length !== (wrap ? 2 : 1) || !isOperation(operations[0], 'scaleText', [factor])
      || (wrap && !isOperation(operations[1], 'allowTextWrap', []))) {
      return [`For measured text scaling use only context.scaleText(${factor}). Set wrap to true and add `
        + 'context.allowTextWrap() after it only if the target text needs wrapping.'];
    }
  }
  return [];
}

const { code, factor, wrap } = JSON.parse(readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify({ findings: checkJavaScript(code, factor, wrap) }));
