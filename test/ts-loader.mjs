// 仅供 node:test 运行 TS 源码时补全无扩展名的相对导入，并将 .vue 存根为空模块
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !/\.[cm]?[jt]s$|\.vue$/.test(specifier)) {
    const base = new URL(specifier, context.parentURL);
    for (const candidate of [base.href + '.ts', base.href + '/index.ts']) {
      if (existsSync(fileURLToPath(candidate))) {
        return nextResolve(pathToFileURL(fileURLToPath(candidate)).href, context);
      }
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith('.vue')) {
    return { format: 'module', source: 'export default {};', shortCircuit: true };
  }
  return nextLoad(url, context);
}
