import { useState } from 'preact/hooks';
import type { Member } from '../../../domain/types';
import { MEMBER_COLORS } from '../../../domain/initial';
import { newId } from '../../../domain/id';
import { useStore } from '../../store';
import { MemberDot } from '../../components/MemberDot';
import { Sheet } from '../../components/Sheet';
import { IconCheck, IconEdit, IconPlus, IconTrash } from '../../icons/icons';

/** Noms lisibles des teintes de `MEMBER_COLORS`, dans le même ordre. */
const COLOR_NAMES = ['vert', 'terre cuite', 'bleu', 'moutarde', 'prune', 'canard'] as const;

function nextColor(members: Member[]): number {
  const used = new Set(members.map((m) => m.color % MEMBER_COLORS.length));
  const free = MEMBER_COLORS.findIndex((_, i) => !used.has(i));
  return free >= 0 ? free : members.length % MEMBER_COLORS.length;
}

export function ColorPicker({ value, onChange }: { value: number; onChange: (c: number) => void }) {
  return (
    <div class="foyer-colors" role="radiogroup" aria-label="Couleur">
      {MEMBER_COLORS.map((c, i) => (
        <button type="button" key={c} role="radio" aria-checked={i === value} aria-label={COLOR_NAMES[i] ?? `Couleur ${i + 1}`} class="foyer-color" style={{ '--swatch': c }} onClick={() => onChange(i)}>
          {i === value && <IconCheck width={18} height={18} />}
        </button>
      ))}
    </div>
  );
}

/** Les membres du foyer : qui ajoute quoi, et qui tient ce téléphone. */
export function MembersSection() {
  const { state, dispatch, toast } = useStore();
  const [editing, setEditing] = useState<Member | null>(null);
  const [name, setName] = useState('');
  const me = state.settings.me;

  const add = () => {
    const n = name.trim();
    if (!n) return;
    dispatch({ type: 'member/add', id: newId(), name: n, color: nextColor(state.members) });
    setName('');
    toast({ text: `${n} rejoint le foyer` });
  };

  return (
    <section class="foyer-section" aria-labelledby="foyer-members-title">
      <h2 class="section-title" id="foyer-members-title">
        Membres <small>{state.members.length}</small>
      </h2>
      <ul class="foyer-members card">
        {state.members.map((m) => (
          <li key={m.id} class="foyer-member">
            <span aria-hidden="true" class="foyer-dot">
              <MemberDot member={m} size={34} />
            </span>
            <span class="foyer-member-name">
              {m.name}
              {m.id === me && <span class="foyer-tag">Ce téléphone</span>}
            </span>
            <button class="icon-btn" onClick={() => setEditing(m)} aria-label={`Modifier ${m.name}`}>
              <IconEdit />
            </button>
          </li>
        ))}
        {state.members.length === 0 && <li class="foyer-member foyer-muted">Aucun membre pour l’instant.</li>}
      </ul>
      <form
        class="foyer-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label class="sr-only" for="foyer-new-member">
          Nouveau membre
        </label>
        <input id="foyer-new-member" class="input" value={name} placeholder="Prénom d’un nouveau membre" maxLength={30} autoComplete="off" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <button type="submit" class="btn primary" disabled={!name.trim()}>
          <IconPlus /> Ajouter
        </button>
      </form>
      <p class="foyer-hint">Chaque article ajouté depuis ce téléphone porte la pastille du membre « Ce téléphone ».</p>

      {editing && <MemberSheet member={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function MemberSheet({ member, onClose }: { member: Member; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const [name, setName] = useState(member.name);
  const [color, setColor] = useState(member.color % MEMBER_COLORS.length);
  const [isMe, setIsMe] = useState(state.settings.me === member.id);
  const last = state.members.length <= 1;

  const save = () => {
    dispatch({ type: 'member/update', memberId: member.id, patch: { name, color } });
    const wasMe = state.settings.me === member.id;
    if (isMe && !wasMe) dispatch({ type: 'settings/update', patch: { me: member.id } });
    if (!isMe && wasMe) dispatch({ type: 'settings/update', patch: { me: null } });
    onClose();
  };

  const remove = () => {
    dispatch({ type: 'member/remove', memberId: member.id });
    toast({ text: `${member.name} a quitté le foyer` });
    onClose();
  };

  return (
    <Sheet title="Modifier le membre" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label class="field">
          <span>Prénom</span>
          <input class="input" value={name} maxLength={30} required onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <div class="field">
          <span>Couleur</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>
        <button type="button" class={`foyer-toggle ${isMe ? 'on' : ''}`} aria-pressed={isMe} onClick={() => setIsMe((v) => !v)}>
          <span class="foyer-toggle-text">
            <strong>C’est moi</strong>
            <small>Ce téléphone appartient à ce membre</small>
          </span>
          <span class="foyer-switch" aria-hidden="true" />
        </button>
        <div class="row-actions">
          <button type="button" class="btn danger" onClick={remove} disabled={last} title={last ? 'Le foyer garde au moins un membre' : undefined}>
            <IconTrash /> Retirer
          </button>
          <button type="submit" class="btn primary">
            Enregistrer
          </button>
        </div>
      </form>
    </Sheet>
  );
}
