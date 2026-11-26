export default function DrawingUnderlay({ value }) {
  if(!value?.visible)return null;
  return <image data-testid="drawing-underlay" href={value.data} x={value.x} y={value.z} width={value.width} height={value.height} opacity={value.opacity} preserveAspectRatio="none" pointerEvents="none" />;
}