/**
 * Text that image generators write, in the shapes confirmed in task 1.1 of the change.
 * ComfyUI: `prompt` is the API-format JSON where every node has `class_type`; `workflow` is the
 * frontend graph with a `nodes` array. Automatic1111: `parameters` is the prompt, an optional
 * negative prompt line, then a settings line that starts `Steps:` and normally has `Sampler:`.
 */

/** A ComfyUI `prompt`. The prompt text, and any extra inputs on the text node, can be chosen. */
export function comfyPrompt(text = 'a cat on a sofa', extraInputs: Record<string, unknown> = {}): string {
  return JSON.stringify({
    '3': { class_type: 'KSampler', inputs: { seed: 1, steps: 20, cfg: 8, sampler_name: 'euler', model: ['4', 0] } },
    '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'model.safetensors' } },
    '6': { class_type: 'CLIPTextEncode', inputs: { text, clip: ['4', 1], ...extraInputs } },
  });
}

export function comfyWorkflow(): string {
  return JSON.stringify({
    last_node_id: 6,
    last_link_id: 9,
    nodes: [
      { id: 3, type: 'KSampler', pos: [415, 186], widgets_values: [1, 'randomize', 20, 8, 'euler'] },
      { id: 4, type: 'CheckpointLoaderSimple', pos: [26, 474], widgets_values: ['model.safetensors'] },
    ],
    links: [],
    version: 0.4,
  });
}

export function a1111Parameters(): string {
  return 'a cat on a sofa\nNegative prompt: blurry\nSteps: 20, Sampler: Euler, Schedule type: Automatic, CFG scale: 7, Seed: 1, Size: 512x512, Model: model';
}
