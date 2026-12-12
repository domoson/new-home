/// <reference types="@webgpu/types" />
import { loadDenoiser } from 'oidn-webgpu'
import type { HDRImageData } from 'oidn-webgpu'

// The GL readback and upload are tightly packed, but OIDN expects the top row
// first. Swap in place so the inference and preview use the same orientation.
export function flipPhotoRows(data: Float32Array, width: number, height: number) {
  const stride = width * 4
  const row = new Float32Array(stride)
  for (let y = 0; y < (height >> 1); ++y) {
    const top = y * stride, bottom = (height - 1 - y) * stride
    row.set(data.subarray(top, top + stride))
    data.copyWithin(top, bottom, bottom + stride)
    data.set(row, bottom)
  }
}

export async function makePhotoDenoiser(signal: AbortSignal) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  signal.throwIfAborted()
  if (!adapter) return null
  const device = await adapter.requestDevice({
    requiredFeatures: (['shader-f16', 'subgroups'] as const).filter(feature => adapter.features.has(feature)),
  })
  try {
    signal.throwIfAborted()
    const base = new URL(import.meta.env.BASE_URL, document.baseURI)
    const response = await fetch(new URL('photo-oidn/rt_hdr.tza', base), { signal })
    if (!response.ok) throw new Error('OIDN-Modell fehlt')
    const weights = await response.arrayBuffer()
    signal.throwIfAborted()
    const core = await loadDenoiser(weights, { hdr: true, device })
    return {
      async run(color: HDRImageData, signal: AbortSignal) {
        flipPhotoRows(color.data, color.width, color.height)
        const { output } = await core.denoise({ color }, { signal })
        flipPhotoRows(output.data, output.width, output.height)
        return output.data
      },
      dispose() { core.dispose(); device.destroy() },
    }
  } catch (error) {
    device.destroy()
    throw error
  }
}
