import {inr} from '../../utils/formatters';export default function Stat({label,value,plain}){return <article className="stat"><span>{label}</span><strong>{plain?value:inr(value)}</strong></article>}
