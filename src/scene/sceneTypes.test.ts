import { describe, expectTypeOf, it } from 'vitest';
import type { SceneNode, SceneWidgetType } from './SceneSchema.js';

describe('SceneWidgetType', () => {
  it('names exactly the types a SceneNode can have', () => {
    expectTypeOf<SceneNode['type']>().toEqualTypeOf<SceneWidgetType>();
  });
});
