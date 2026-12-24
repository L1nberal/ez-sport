export interface Quality {
  readonly name: 'high' | 'phone';
  readonly maxPixelRatio: number;
  readonly shadowMapSize: number;
  readonly bloom: boolean;
  /** Width of the picture of the city in the river. 0: the water works it out more simply. */
  readonly mirror: number;
  readonly grassTufts: number;
  readonly flowers: number;
}

const HIGH: Quality = {
  name: 'high',
  maxPixelRatio: 2,
  shadowMapSize: 2048,
  bloom: true,
  mirror: 1024,
  grassTufts: 7000,
  flowers: 520,
};
const PHONE: Quality = {
  name: 'phone',
  maxPixelRatio: 1.5,
  shadowMapSize: 1024,
  bloom: false,
  mirror: 0,
  grassTufts: 2200,
  flowers: 200,
};

/** Touch devices get the lighter preset. `?quality=high` or `?quality=phone` overrides it. */
export function chooseQuality(params: URLSearchParams): Quality {
  const wanted = params.get('quality');
  if (wanted === 'high') return HIGH;
  if (wanted === 'phone') return PHONE;
  return window.matchMedia('(pointer: coarse)').matches ? PHONE : HIGH;
}
