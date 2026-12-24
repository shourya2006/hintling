// Every expression is just a set of numbers. The pet slides from one set to the next.
//
// upper, lower : how far each eyelid is open, in degrees from the middle of the eye
// eyeLine      : draws a closed eye. 1 is a happy ^ shape, -1 is a sleepy one
// slant        : tilts the eyelids (+ looks worried, - looks focused)
// browY        : lifts the eyebrows
// browTilt     : + raises the inner ends (worried), - lowers them (focused)
// smile        : 1 is a big smile, -1 is a frown
// roll         : tilts the head sideways
// look         : a fixed place to look at. When it is missing, the pet looks at your cursor
export const moods = {
    watching: { upper: 46, lower: -48, slant: 0, browY: 0, browTilt: 4, smile: 0.35, roll: 0, pupil: 1 },
    worried: { upper: 50, lower: -46, slant: 9, browY: 0.03, browTilt: 22, smile: -0.5, roll: 0.07, pupil: 1.15 },
    reading: { upper: 22, lower: -32, slant: -5, browY: -0.05, browTilt: -14, smile: 0, roll: 0.03, pupil: 0.85, look: [-0.7, -0.15] },
    asking: { upper: 60, lower: -54, slant: 2, browY: 0.09, browTilt: 9, smile: 0.5, roll: -0.13, pupil: 1.15 },
    happy: { upper: 3, lower: 3, slant: 0, browY: 0.07, browTilt: 6, smile: 1, roll: 0, pupil: 1.1, look: [0, 0], eyeLine: 1 },
    asleep: { upper: -8, lower: -8, slant: 3, browY: -0.04, browTilt: 7, smile: 0.12, roll: 0.12, pupil: 1, look: [0, 0], eyeLine: -1 }
}
