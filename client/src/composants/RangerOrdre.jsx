import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Les éléments ne bougent que de haut en bas
const vertical = ({ transform }) => ({ ...transform, x: 0 })

// « Remettre dans l'ordre » : l'élève glisse les éléments (ou utilise les flèches), puis valide.
// changer(ids) : appelé à chaque déplacement (le parent garde l'ordre pour l'envoyer si le temps finit)
export function RangerOrdre({ elements, ordre, changer, bloque, valider }) {
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const parId = Object.fromEntries(elements.map((e) => [e.id, e]))
  const ids = ordre.filter((id) => parId[id])

  function deplacer(de, vers) {
    if (vers < 0 || vers >= ids.length) return
    changer(arrayMove(ids, de, vers))
  }

  return (
    <div className="ranger-ordre">
      <p className="consigne">{t('Glissez les éléments pour les remettre dans l’ordre, puis validez.')}</p>
      <DndContext sensors={capteurs} collisionDetection={closestCenter} modifiers={[vertical]}
        accessibility={{ announcements: ANNONCES, screenReaderInstructions: CONSIGNES }}
        onDragEnd={({ active, over }) => { if (over && active.id !== over.id) deplacer(ids.indexOf(active.id), ids.indexOf(over.id)) }}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="ranger-liste">
            {ids.map((id, i) => (
              <Element key={id} id={id} texte={parId[id].texte} rang={i + 1} total={ids.length} bloque={bloque}
                monter={() => deplacer(i, i - 1)} descendre={() => deplacer(i, i + 1)} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <button type="button" className="bouton bouton-pilule bouton-citron bouton-valider" disabled={bloque} onClick={valider}>
        {t('Valider cet ordre')}
      </button>
    </div>
  )
}

function Element({ id, texte, rang, total, bloque, monter, descendre }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: bloque })
  const style = { transform: CSS.Transform.toString(transform), transition }
  return (
    <li ref={setNodeRef} style={style} className={`ranger-element${isDragging ? ' en-deplacement' : ''}`}>
      <span className="ranger-poignee" {...attributes} {...listeners} aria-label={t('{texte}, place {rang} sur {total}. Espace pour le déplacer.', { texte, rang, total })}>
        <span className="lettre">{rang}</span>
        <span className="ranger-texte" dir="auto">{texte}</span>
        <Icone nom="poignee" taille={18} />
      </span>
      <span className="ranger-fleches">
        <button type="button" className="bouton-icone" disabled={bloque || rang === 1} onClick={monter} aria-label={`Monter « ${texte} »`}><Icone nom="triMonte" taille={16} /></button>
        <button type="button" className="bouton-icone" disabled={bloque || rang === total} onClick={descendre} aria-label={`Descendre « ${texte} »`}><Icone nom="triDescend" taille={16} /></button>
      </span>
    </li>
  )
}

const CONSIGNES = { draggable: t('Pour déplacer un élément : Espace pour le prendre, flèches haut et bas pour le déplacer, Espace pour le poser.') }
const ANNONCES = {
  onDragStart: () => t('Élément pris.'),
  onDragOver: ({ over }) => (over ? t('Nouvelle place choisie.') : t('Hors de la liste.')),
  onDragEnd: ({ over }) => (over ? t('Élément posé.') : t('Élément reposé à sa place.')),
  onDragCancel: () => t('Déplacement annulé.'),
}
