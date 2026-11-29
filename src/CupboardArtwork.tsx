import { useId } from 'react'
import { stockStatus, type Item } from './domain'

type Shape = 'produce' | 'jar' | 'bag' | 'bottle' | 'carton' | 'box'
export function objectShape(item: Item): Shape {
  if (item.category === 'Fruits & Vegetables') return 'produce'
  if (['Spices', 'Dry Fruits & Seeds', 'Sauce', 'Canned'].includes(item.category)) return 'jar'
  if (['Oil', 'Beverages', 'Home toiletries'].includes(item.category)) return 'bottle'
  if (item.category === 'Dairy & Eggs') return /egg|cheese|butter/i.test(item.name) ? 'box' : 'carton'
  if (item.category === 'Grains & Bread') return 'bag'
  return 'box'
}
function ProduceDrawing({ name, fill, dark }: { name: string; fill: string; dark: string }) {
  if (/banana/i.test(name)) return <g data-produce="banana" stroke="#957036" strokeWidth="1.5">
    <path d="M30 31c-7 46 27 70 62 55-21 35-64 29-72-5-5-22 0-39 10-50z" fill="#e3bc62" />
    <path d="M44 25c-5 42 19 70 49 69-20 19-48 9-58-15-7-21-3-43 9-54z" fill="#f1d17f" />
    <path d="M52 23c4 41 17 59 41 70-31 0-49-29-41-70z" fill="#d8ad51" />
    <path d="M27 30l5-9M43 25l4-10M51 23l3-9" stroke="#61563a" strokeWidth="5" />
  </g>
  if (/carrot|radish|beet/i.test(name)) return <g data-produce="root">
    <path d="M39 44c-2-17 44-17 43 1-5 31-20 63-25 68-5-9-15-40-18-69z" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M57 35C28 26 31 10 35 9c18 4 21 15 22 26zm5 0c-5-22 2-31 8-32 13 16 6 24-8 32zm4 1c11-25 25-26 29-20-6 18-15 20-29 20z" fill="#66814d" stroke="#496537" />
    <path d="M42 57h17M62 72h12M49 88h13" stroke={dark} fill="none" opacity=".65" />
  </g>
  if (/mushroom/i.test(name)) return <g data-produce="mushroom">
    <path d="M43 59h33l8 49H34z" fill="#e5d6b8" stroke="#a2957c" strokeWidth="1.5" />
    <path d="M18 65c-1-54 83-60 85 0-27 13-57 13-85 0z" fill="#ae8b69" stroke="#79634e" strokeWidth="1.5" />
    <path d="M23 63c26 13 51 13 75 0" fill="none" stroke="#e6cfac" strokeWidth="4" />
    <circle cx="43" cy="42" r="5" fill="#d0b396" /><circle cx="69" cy="33" r="4" fill="#d0b396" />
  </g>
  if (/cauliflower|broccoli/i.test(name)) return <g data-produce="florets">
    <path d="M24 67c-10 25 12 45 37 48 29-3 45-20 39-45L60 97z" fill="#6c8a4e" stroke="#486834" strokeWidth="1.5" />
    <path d="M23 72c-13-14-6-35 13-34 0-20 23-28 35-15 17-10 35 5 30 22 17 10 8 32-7 32-20 17-50 18-71-5z" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M40 40c14 2 17 10 12 16M77 41c-14 3-14 14-6 20M41 77c12-15 22-11 27-4" fill="none" stroke={dark} opacity=".45" />
  </g>
  if (/onion|garlic/i.test(name)) return <g data-produce="bulb">
    <path d="M55 17h12l-2 21c40 23 44 56 17 72H36c-25-17-20-52 20-73z" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M56 39c-21 39-17 57-9 70M62 39c4 31 14 56 9 70M34 108l9 8M56 111v8M80 109l-6 9" stroke={dark} fill="none" opacity=".7" />
  </g>
  if (/brinjal|eggplant/i.test(name)) return <g data-produce="aubergine">
    <path d="M53 37c-41 2-45 62-11 75 27 10 48-8 49-28 2-20-27-29-20-45z" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M50 38l6-15 11 9 13-6-2 19-12-5-14 7zM65 30c-6-11-2-18 10-21" fill="#66814d" stroke="#496537" strokeWidth="3" />
    <path d="M38 62c-13 18-10 32-1 39" stroke="#fff" opacity=".2" strokeWidth="4" fill="none" />
  </g>
  if (/cucumber/i.test(name)) return <g data-produce="cucumber" stroke={dark} strokeWidth="1.5">
    <rect x="40" y="22" width="36" height="88" rx="18" transform="rotate(22 60 65)" fill={fill} />
    <path d="M71 24l5-9M51 41l-3 3M44 62l-3 3M62 56l-3 3M51 83l-3 3M63 76l-3 3" stroke={dark} strokeWidth="3" strokeLinecap="round" />
  </g>
  if (/drumstick/i.test(name)) return <g data-produce="drumstick" stroke={dark} strokeWidth="1.5">
    <path d="M37 113L56 15h11l-21 99zM64 116L79 27h10l-14 90z" fill={fill} />
    <path d="M41 108L62 19M69 110L84 31" stroke="#c7d3a6" />
  </g>
  if (/bean|chilli|okra/i.test(name)) return <g data-produce="pods" stroke={dark} strokeWidth="1.5">
    <path d="M23 106c8-23 41-36 52-79 24 35-5 73-52 79z" fill={fill} />
    <path d="M37 114c6-38 32-47 54-72 11 39-20 66-54 72z" fill={fill} />
    <path d="M41 91c22-14 32-34 35-53M54 97c17-11 25-27 33-42" stroke="#c0cf9c" fill="none" opacity=".6" />
    <path d="M76 28l2-12M90 42l5-9" stroke="#63814d" strokeWidth="4" />
  </g>
  if (/cabbage|spinach|lettuce|leaf|coriander|mint/i.test(name)) return <g data-produce="leaves">
    <ellipse cx="60" cy="73" rx="42" ry="39" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M31 50c-9 24 9 38 27 51-9-29-2-41 19-53M86 53c-21 7-24 25-19 56M22 72c16-5 20 10 29 12M33 36c22-14 49 0 52 27" fill="none" stroke={dark} strokeWidth="2" />
    <path d="M60 58c-3-13 4-24 15-29" stroke="#dae4b3" opacity=".6" fill="none" strokeWidth="3" />
  </g>
  if (/potato|ginger/i.test(name)) return <g data-produce="tuber">
    <path d="M23 79c-7-22 16-43 41-43 17-20 47-1 38 23 15 34-11 58-39 52-27 11-43-8-40-32z" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M38 68l5-3M73 48l4 3M83 82l-5 4M52 93l-4 2" stroke={dark} strokeWidth="3" strokeLinecap="round" />
  </g>
  if (/capsicum|bell pepper/i.test(name)) return <g data-produce="pepper" stroke={dark} strokeWidth="1.5">
    <path d="M59 41c-27-24-55 7-36 55 6 20 25 16 37 12 13 5 32 8 37-14 19-46-10-77-38-53z" fill={fill} />
    <path d="M61 40c-4-16 1-20 13-23" fill="none" stroke="#52754a" strokeWidth="7" />
    <path d="M48 47c-11 16-9 41-3 56M72 45c13 19 10 43 3 57" fill="none" stroke={dark} opacity=".5" />
  </g>
  if (/watermelon/i.test(name)) return <g data-produce="watermelon">
    <ellipse cx="60" cy="69" rx="46" ry="36" fill="#729257" stroke="#45673b" strokeWidth="2" />
    <path d="M34 40c-16 28-16 36 0 58M50 34c-12 27-12 47 0 70M69 34c10 27 10 46 0 70M87 41c15 23 15 31 0 56" stroke="#bac77d" strokeWidth="6" fill="none" />
    <path d="M18 53c5-7 9-11 15-14" stroke="#dce2b6" opacity=".4" strokeWidth="3" fill="none" />
  </g>
  if (/papaya/i.test(name)) return <g data-produce="papaya" strokeWidth="1.5">
    <path d="M58 23c-28 12-42 64-18 86 11 10 38 10 50-10 20-32-1-79-32-76z" fill="#c9b16b" stroke="#8c8a43" />
    <path d="M59 31c-20 15-34 61-17 72 15 11 41 8 46-15 7-29-8-59-29-57z" fill="#e6a161" stroke="#b87d3b" />
    <ellipse cx="64" cy="71" rx="13" ry="27" transform="rotate(12 64 71)" fill="#5f4936" />
    <path d="M60 50l8 9-11 9 16 7-17 9 10 10" stroke="#b39b66" strokeWidth="4" fill="none" strokeDasharray="1 5" strokeLinecap="round" />
  </g>
  if (/orange|lemon/i.test(name)) return <g data-produce="citrus">
    <circle cx="60" cy="71" r="40" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M55 33l5-8 6 8M60 27c8-16 23-15 28-10-12 11-18 10-28 10z" fill="#64854d" stroke="#496537" />
    <path d="M35 49l2 1M27 70l2 1M38 90l2 1M78 96l2 1M87 61l2 1M62 52l2 1" stroke={dark} strokeWidth="2" strokeLinecap="round" />
  </g>
  if (/tomato/i.test(name)) return <g data-produce="tomato">
    <ellipse cx="60" cy="77" rx="43" ry="35" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M60 48l-22-8 13 17-17 8 24-2 10 14 2-19 20-6-22-3-6-15z" fill="#66814d" stroke="#496537" />
    <path d="M31 70c-5 9-4 16 0 23" stroke="#fff" opacity=".25" strokeWidth="4" fill="none" />
  </g>
  if (/apple/i.test(name)) return <g data-produce="apple">
    <path d="M59 45c-24-25-57-4-43 36 9 28 26 35 44 29 21 8 40-7 47-31 10-36-21-56-48-34z" fill={fill} stroke={dark} strokeWidth="1.5" />
    <path d="M59 45c-5-15-3-21 3-29" stroke="#65553a" strokeWidth="5" fill="none" />
    <path d="M63 33c8-20 21-21 31-12-9 13-16 14-31 12z" fill="#66814d" stroke="#496537" />
    <path d="M30 60c-9 12-8 24-2 33" stroke="#fff" opacity=".25" strokeWidth="4" fill="none" />
  </g>
  return <g data-produce="basket">
    <path d="M28 65c-5-50 69-50 64 0" stroke="#997c55" strokeWidth="6" fill="none" />
    <path d="M21 59h78l-10 53H31z" fill="#b49a72" stroke="#796447" strokeWidth="2" />
    <path d="M25 73h70M28 86h64M30 99h60M41 61l3 48M60 61v49M80 61l-4 48" stroke="#dec59c" strokeWidth="3" />
  </g>
}
export default function CupboardArtwork({ item }: { item: Item }) {
  const id = useId().replace(/:/g, '')
  const shape = objectShape(item)
  const palette: Record<Shape, string[]> = {
    produce: ['#a4b97d', '#52754a'], jar: ['#bf9f67', '#73583c'], bag: ['#d6b787', '#947249'],
    bottle: ['#9aa780', '#4c6753'], carton: ['#e9dbc0', '#a98e65'], box: ['#b88466', '#795943'],
  }
  const produceColours = /brinjal|onion|beet/i.test(item.name) ? ['#b18a99', '#704b68']
    : /banana|lemon|corn|orange/i.test(item.name) ? ['#d8bc79', '#a68844']
    : /apple|tomato|carrot|chilli|red bell/i.test(item.name) ? ['#cb9277', '#934f46'] : palette.produce
  const specificColours = /orange/i.test(item.name) ? ['#e3aa5f', '#b37b39']
    : /yellow bell/i.test(item.name) ? ['#dfca70', '#a68d3c']
    : /carrot/i.test(item.name) ? ['#eaa277', '#bf613d']
    : /cauliflower/i.test(item.name) ? ['#eee4c5', '#afa98a']
    : /potato|ginger/i.test(item.name) ? ['#ba9a6f', '#826642'] : produceColours
  const [light, dark] = shape === 'produce' ? specificColours : palette[shape]
  const status = stockStatus(item)
  const fill = 'url(#' + id + '-body)'
  const label = <g><rect x="33" y="58" width="54" height="34" rx="3" fill="#eee4ce" stroke="#aa946f" strokeWidth=".7" />
    <path d="M56 76c-9-1-12-8-10-12 7 0 12 6 10 12zm2-1c0-8 7-13 12-12-1 8-5 12-12 12z" fill={dark} opacity=".85" />
    <path d="M59 69v13M45 85h30" stroke={dark} strokeWidth="1.2" /></g>
  return <svg className={'cupboard-artwork ' + status} viewBox="0 0 120 126" aria-hidden="true" data-shape={shape}>
    <defs><linearGradient id={id + '-body'} x1="0" y1="0" x2="1" y2=".15"><stop stopColor={light} /><stop offset=".5" stopColor={light} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
    <ellipse cx="60" cy="116" rx="39" ry="5" fill="#000" opacity=".16" />
    {shape === 'jar' && <g><path d="M31 30h58v13l5 9v53q0 9-9 9H35q-9 0-9-9V52l5-9z" fill={fill} stroke={dark} strokeWidth="1.5" />
      <rect x="29" y="20" width="62" height="13" rx="3" fill="#7c6b56" stroke="#554c40" /><path d="M33 25h54M35 37v63" stroke="#fff" opacity=".2" strokeWidth="3" />{label}</g>}
    {shape === 'bag' && <g><path d="M34 18h52l-3 12 12 72-6 12H31l-6-12 12-72z" fill={fill} stroke={dark} strokeWidth="1.5" />
      <path d="M35 21h50M29 104h62M38 30l6 22M80 32l-3 21" stroke={dark} fill="none" opacity=".6" />{label}</g>}
    {shape === 'bottle' && <g><path d="M47 25h26v19c0 9 18 9 18 24v36q0 9-9 9H38q-9 0-9-9V68c0-15 18-15 18-24z" fill={fill} stroke={dark} strokeWidth="1.5" />
      <rect x="45" y="15" width="30" height="13" rx="3" fill="#b29d74" stroke="#736549" /><path d="M38 70v30M51 34v9" stroke="#fff" strokeWidth="4" opacity=".25" />{label}</g>}
    {shape === 'carton' && <g><path d="M33 36l14-18h27l13 18v77H33z" fill={fill} stroke={dark} strokeWidth="1.5" />
      <path d="M33 36h54M47 18l13 18v77M74 18v13l13 5" fill="none" stroke={dark} /><path d="M48 18h25" stroke="#eee4ce" strokeWidth="5" />
      <path d="M33 94h54v17H33" fill={dark} opacity=".5" />{label}</g>}
    {shape === 'box' && <g><path d="M27 31l58-7 10 10v77l-58 5-10-9z" fill={fill} stroke={dark} strokeWidth="1.5" />
      <path d="M27 31l10 10 58-7M37 41v75M27 98l10 9 58-6" fill="none" stroke={dark} opacity=".6" />{label}</g>}
    {shape === 'produce' && <ProduceDrawing name={item.name} fill={fill} dark={dark} />}
  </svg>
}
