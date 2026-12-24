import { loadPyodide } from '/pyodide/pyodide.mjs'

const RUNNER = `
import json, traceback, copy, io, contextlib, sys

def run_tests(code, fn, tests):
    tests = json.loads(tests)
    env = {'__name__': 'solution'}
    out = io.StringIO()

    def error_line(err):
        if isinstance(err, SyntaxError):
            return err.lineno
        ans = None
        for frame in traceback.extract_tb(err.__traceback__):
            if frame.filename == 'solution.py':
                ans = frame.lineno
        return ans

    def fail(err):
        text = type(err).__name__
        message = err.msg if isinstance(err, SyntaxError) else str(err)
        return json.dumps({'error': text + ': ' + message if message else text, 'line': error_line(err), 'printed': out.getvalue()[-2000:]})

    with contextlib.redirect_stdout(out):
        try:
            exec(compile(code, 'solution.py', 'exec'), env)
        except BaseException as err:
            return fail(err)

        if not callable(env.get(fn)):
            return json.dumps({'error': 'Keep the function name ' + fn, 'line': 1, 'printed': ''})

        results = []
        for args, want in tests:
            try:
                got = env[fn](*copy.deepcopy(args))
            except BaseException as err:
                return fail(err)
            results.append({'args': args, 'want': want, 'got': repr(got), 'ok': type(got) == type(want) and got == want})

    return json.dumps({'results': results, 'printed': out.getvalue()[-2000:]})
`

const ready = loadPyodide({ indexURL: '/pyodide/' }).then((py) => {
    py.runPython(RUNNER)
    py.runPython('sys.setrecursionlimit(900)')
    self.postMessage({ type: 'ready' })
    return py
}).catch((err) => self.postMessage({ type: 'broken', error: String(err) }))

self.onmessage = async ({ data }) => {
    const py = await ready
    const ans = py.globals.get('run_tests')(data.code, data.fn, JSON.stringify(data.tests))
    self.postMessage({ type: 'done', ...JSON.parse(ans) })
}
