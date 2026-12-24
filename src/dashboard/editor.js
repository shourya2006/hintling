import { EditorView, keymap, lineNumbers, drawSelection, Decoration } from '@codemirror/view'
import { EditorState, StateEffect, StateField } from '@codemirror/state'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { indentUnit, bracketMatching, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { python } from '@codemirror/lang-python'
import { tags } from '@lezer/highlight'

const setMarked = StateEffect.define()

const marked = StateField.define({
    create: () => Decoration.none,
    update: (value, tr) => {
        let ans = tr.docChanged ? Decoration.none : value
        tr.effects.forEach((ele) => {
            if (ele.is(setMarked)) {
                ans = ele.value === null ? Decoration.none : Decoration.set([Decoration.line({ class: 'marked' }).range(ele.value)])
            }
        })
        return ans
    },
    provide: (field) => EditorView.decorations.from(field)
})

const colors = HighlightStyle.define([
    { tag: tags.keyword, color: 'var(--bad)' },
    { tag: [tags.string, tags.number, tags.bool, tags.null], color: 'var(--good)' },
    { tag: tags.comment, color: 'var(--quiet)' },
    { tag: tags.definition(tags.function(tags.variableName)), color: 'var(--ink)', fontWeight: '700' }
])

export const createEditor = (parent, { onChange, onRun, onScroll }) => {
    let quiet = false
    let lastMark = 0

    const extensions = [
        lineNumbers(),
        history(),
        drawSelection(),
        bracketMatching(),
        indentUnit.of('    '),
        python(),
        syntaxHighlighting(colors),
        marked,
        keymap.of([{ key: 'Mod-Enter', run: () => { onRun(); return true } }, indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({ 'aria-label': 'Python code' }),
        EditorView.updateListener.of((update) => {
            if (update.docChanged && !quiet) {
                onChange(update.state.doc.toString())
            }
        })
    ]
    const view = new EditorView({ parent, state: EditorState.create({ doc: '', extensions }) })

    // marking a line can scroll the editor by itself, so ignore that
    view.scrollDOM.addEventListener('scroll', () => {
        if (Date.now() - lastMark > 400) {
            onScroll()
        }
    })

    const getCode = () => view.state.doc.toString()

    const setCode = (code) => {
        quiet = true
        view.setState(EditorState.create({ doc: code, extensions, selection: { anchor: code.length } }))
        quiet = false
    }

    // marks a line and says where it is in the window
    const markLine = (n) => {
        if (n === null || n < 1 || n > view.state.doc.lines) {
            view.dispatch({ effects: setMarked.of(null) })
            return null
        }
        lastMark = Date.now()
        const { from, to, text } = view.state.doc.line(n)
        const first = from + text.length - text.trimStart().length
        view.dispatch({ effects: [setMarked.of(from), EditorView.scrollIntoView(from, { y: 'nearest' })] })
        const start = view.coordsAtPos(first)
        const end = view.coordsAtPos(to)
        if (!start || !end) {
            return null
        }
        return { x: start.left, y: start.top, w: end.right - start.left, h: start.bottom - start.top }
    }

    const getFocus = () => view.state.doc.lineAt(view.state.selection.main.head).number - 1

    return { getCode, setCode, markLine, getFocus, focus: () => view.focus() }
}
