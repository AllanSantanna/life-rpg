import { useId, useState, type FormEvent } from 'react';
import { ActionButton } from '../../shared/components/ActionButton';
import { Icon } from '../../shared/components/Icon';
import {
  genderLabels,
  playerGenders,
  type PlayerGender,
  type PlayerProfile,
} from './types';

/**
 * Editar perfil (`/perfil/editar`): dados pessoais do personagem, separados
 * da ficha. Reúne nome e gênero; novas opções de personalização entram aqui.
 * Nada aqui altera registros, XP, classe ou Radar.
 */
export function ProfileEditPage({
  profile,
  onSave,
  onBack,
}: {
  profile: PlayerProfile;
  /** Retorna a mensagem de erro de validação, ou `null` quando salvo. */
  onSave: (changes: {
    name: string;
    gender: PlayerGender | null;
  }) => string | null;
  onBack: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(profile.name);
  const [gender, setGender] = useState(profile.gender ?? null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  function submit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    const failure = onSave({ name, gender });
    setError(failure ?? '');
    if (!failure) {
      setName(name.trim());
      setMessage('Perfil salvo.');
    }
  }
  return (
    <div className="profile-edit-page">
      <button
        type="button"
        className="text-action profile-edit-back"
        onClick={onBack}
      >
        <Icon name="back" size={18} />
        Voltar ao Perfil
      </button>
      <section
        className="panel record-section profile-edit"
        aria-labelledby={`${id}-title`}
      >
        <h2 id={`${id}-title`}>Dados do personagem</h2>
        <form onSubmit={submit} className="profile-edit-form" noValidate>
          <div className="profile-name-form">
            <label htmlFor="character-name">Nome do jogador</label>
            <input
              id="character-name"
              value={name}
              maxLength={40}
              required
              aria-invalid={!!error || undefined}
              aria-describedby={error ? 'character-name-error' : undefined}
              onChange={(event) => setName(event.target.value)}
              autoComplete="nickname"
            />
            {error && (
              <p
                id="character-name-error"
                className="record-error"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
          <div
            role="group"
            aria-labelledby={`${id}-gender`}
            aria-describedby={`${id}-gender-hint`}
            className="profile-gender"
          >
            <span id={`${id}-gender`} className="profile-gender__label">
              Gênero do personagem
            </span>
            <div className="profile-gender__options">
              {playerGenders.map((option) => (
                <button
                  type="button"
                  key={option}
                  className={`filter-button ${gender === option ? 'active' : ''}`}
                  aria-pressed={gender === option}
                  onClick={() => setGender(option)}
                >
                  {genderLabels[option]}
                </button>
              ))}
            </div>
            <small id={`${id}-gender-hint`} className="profile-gender__hint">
              {gender
                ? 'Usado nas próximas personalizações do personagem.'
                : 'Não informado. Escolha uma opção para usar nas próximas personalizações.'}
            </small>
          </div>
          <div className="profile-edit-actions">
            <ActionButton type="submit" icon="check">
              Salvar perfil
            </ActionButton>
          </div>
          <p className="profile-feedback" role="status">
            {message}
          </p>
        </form>
      </section>
    </div>
  );
}
