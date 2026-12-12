import { expect, test } from 'vitest'
import { flipPhotoRows } from './photoDenoise'

test('reorders whole RGBA float rows and round-trips odd heights', () => {
  const pixels = Float32Array.from({ length: 24 }, (_, i) => i)
  const original = pixels.slice()
  flipPhotoRows(pixels, 2, 3)
  expect([...pixels]).toEqual([...original.slice(16), ...original.slice(8, 16), ...original.slice(0, 8)])
  flipPhotoRows(pixels, 2, 3)
  expect(pixels).toEqual(original)
})
