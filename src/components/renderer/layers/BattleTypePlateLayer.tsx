/**
 * Battle type plate — drawn above the rules parchment so type sits at a higher
 * z-index than the rules panel (MotM / Zendikar stack).
 */
import { memo, useMemo } from 'react'
import { Layer, Shape } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  BEVEL_INSET,
  M15_PAINTED_FRAME_ACTIVE,
  getStandardLayoutGeometry,
} from '../../../authority/geometryAuthority'
import { getBattleTypeRect } from '../../../authority/battleLayoutAuthority'
import { isBattleLayout, type LayoutId } from '../../../authority/layoutTaxonomy'
import { landFullArtManaCircleKeyToBracketToken } from '../../../authority/landFullArtManaCircle'
import { resolveEffectiveNameplateShape } from '../../../authority/nameplateShapeAuthority'
import {
  getM15ProxyPanelShadowProps,
  proxyPanelsUseM15Style,
} from '../../../authority/m15ProxyPanelStyleAuthority'
import { resolveProceduralIdentity, useCardStore } from '../../../store/useCardStore'
import { createBoxPanelInnerFillStyle } from '../../../authority/boxPanelFillAuthority'
import { usePanelBackgroundImage } from '../../../hooks/usePanelBackgroundImage'
import { effectivePanelBackground } from '../../../authority/panelBackgroundAuthority'
import { drawBeveledFrameOnContext } from './frameBevelDrawing'

const FRAME_SHADOW_BLUR = 3
const FRAME_SHADOW_OPACITY = 0.4
const FRAME_SHADOW_OFFSET = { x: 1, y: 1 }

function darkenHex(hex: string, amount: number): string {
  const n = hex.replace(/^#/, '')
  if (n.length !== 6) return hex
  const r = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(0, 2), 16) * (1 - amount))))
  const g = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(2, 4), 16) * (1 - amount))))
  const b = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(4, 6), 16) * (1 - amount))))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function lightenHex(hex: string, amount: number): string {
  const n = hex.replace(/^#/, '')
  if (n.length !== 6) return hex
  const r = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(0, 2), 16) + (255 - parseInt(n.slice(0, 2), 16)) * amount)))
  const g = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(2, 4), 16) + (255 - parseInt(n.slice(2, 4), 16)) * amount)))
  const b = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(4, 6), 16) + (255 - parseInt(n.slice(4, 6), 16)) * amount)))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function BattleTypePlateLayer() {
  const { barRadius } = getStandardLayoutGeometry()

  const {
    activeLayout,
    cardTypeLine,
    colorIdentity,
    cardName,
    manaCost,
    autoColorEnabled,
    manualColorKey,
    manualColorHex1,
    manualColorHex2,
    manualColorHex3,
    manualColorHex4,
    manualColorHex5,
    manualColorCount,
    landFullArtManaCircleKey,
    typeLineBoxColor,
    typeLineBoxGradientEnabled,
    typeLineBoxGradientDirection,
    typeLineBoxGradientSaturation,
    typeLineBoxGradientReversed,
    panelFrostEnabled,
    panelFrostOpacity,
    typeBarShape,
    bezierPlateEnabled,
    panelBackgroundPreview,
  } = useCardStore(
    (s) => ({
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      cardTypeLine: s.cardData.typeLine,
      colorIdentity: s.cardData.colorIdentity,
      cardName: s.cardData.name,
      manaCost: s.cardData.manaCost,
      autoColorEnabled: s.autoColorEnabled,
      manualColorKey: s.manualColorKey,
      manualColorHex1: s.manualColorHex1,
      manualColorHex2: s.manualColorHex2,
      manualColorHex3: s.manualColorHex3,
      manualColorHex4: s.manualColorHex4,
      manualColorHex5: s.manualColorHex5,
      manualColorCount: s.manualColorCount,
      landFullArtManaCircleKey: s.cardData.landFullArtManaCircleKey,
      typeLineBoxColor: s.cardData.typeLineBoxColor,
      typeLineBoxGradientEnabled: s.cardData.typeLineBoxGradientEnabled,
      typeLineBoxGradientDirection: s.cardData.typeLineBoxGradientDirection,
      typeLineBoxGradientSaturation: s.cardData.typeLineBoxGradientSaturation,
      typeLineBoxGradientReversed: s.cardData.typeLineBoxGradientReversed,
      panelFrostEnabled: s.cardData.panelFrostEnabled,
      panelFrostOpacity: s.cardData.panelFrostOpacity,
      typeBarShape: s.cardData.typeBarShape,
      bezierPlateEnabled: s.cardData.bezierPlateEnabled,
      panelBackgroundPreview: s.panelBackgroundPreview,
    }),
    shallow,
  )

  const battle = isBattleLayout(activeLayout)
  const typeInner = battle ? getBattleTypeRect() : null
  const typeOuterX = typeInner ? typeInner.x - BEVEL_INSET : 0
  const typeOuterY = typeInner ? typeInner.y - BEVEL_INSET : 0
  const typeOuterW = typeInner ? typeInner.width + 2 * BEVEL_INSET : 0
  const typeOuterH = typeInner ? typeInner.height + 2 * BEVEL_INSET : 0
  const effectiveTypeBarShape = resolveEffectiveNameplateShape(bezierPlateEnabled, typeBarShape)

  const identityManaCost =
    landFullArtManaCircleKeyToBracketToken(landFullArtManaCircleKey) || (manaCost ?? '')
  const resolvedIdentity = useMemo(
    () =>
      resolveProceduralIdentity(
        cardTypeLine,
        colorIdentity,
        cardName,
        identityManaCost,
        autoColorEnabled,
        manualColorKey,
        manualColorHex1,
        manualColorHex2,
        manualColorHex3,
        manualColorHex4,
        manualColorHex5,
        manualColorCount,
      ),
    [
      cardTypeLine,
      colorIdentity,
      cardName,
      identityManaCost,
      autoColorEnabled,
      manualColorKey,
      manualColorHex1,
      manualColorHex2,
      manualColorHex3,
      manualColorHex4,
      manualColorHex5,
      manualColorCount,
    ],
  )

  const effectiveTypeLineBoxColor = useMemo(
    () => effectivePanelBackground('typeLineBoxColor', typeLineBoxColor, panelBackgroundPreview),
    [typeLineBoxColor, panelBackgroundPreview],
  )
  const typeLineBoxBgImage = usePanelBackgroundImage(effectiveTypeLineBoxColor)

  const identityStroke = resolvedIdentity.stroke
  const outerStrokeColor = useMemo(() => darkenHex(identityStroke, 0.4), [identityStroke])
  const bevelColors = useMemo(
    () => ({
      raisedBevelLight: lightenHex(identityStroke, 0.78),
      raisedBevelDark: darkenHex(identityStroke, 0.18),
      recessedBevelLight: lightenHex(identityStroke, 0.55),
      recessedBevelDark: darkenHex(identityStroke, 0.25),
    }),
    [identityStroke],
  )

  const useM15PanelStyle = proxyPanelsUseM15Style(M15_PAINTED_FRAME_ACTIVE)
  const typePanelShadow = useM15PanelStyle
    ? getM15ProxyPanelShadowProps()
    : {
        shadowColor: '#000',
        shadowBlur: FRAME_SHADOW_BLUR,
        shadowOffset: FRAME_SHADOW_OFFSET,
        shadowOpacity: FRAME_SHADOW_OPACITY,
      }

  if (!battle || !typeInner) return null

  return (
    <Layer listening={false}>
      <Shape
        x={typeOuterX}
        y={typeOuterY}
        sceneFunc={(ctx, _shape) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          const inner = createBoxPanelInnerFillStyle(
            c,
            typeOuterW,
            typeOuterH,
            effectiveTypeLineBoxColor,
            typeLineBoxGradientEnabled,
            typeLineBoxGradientDirection,
            typeLineBoxGradientSaturation,
            typeLineBoxGradientReversed,
            typeLineBoxBgImage,
            panelFrostEnabled,
            panelFrostOpacity,
          )
          drawBeveledFrameOnContext(
            c,
            typeOuterW,
            typeOuterH,
            barRadius,
            inner,
            'raised',
            outerStrokeColor,
            bevelColors,
            { shape: effectiveTypeBarShape },
          )
        }}
        listening={false}
        {...typePanelShadow}
      />
    </Layer>
  )
}

export default memo(BattleTypePlateLayer)
