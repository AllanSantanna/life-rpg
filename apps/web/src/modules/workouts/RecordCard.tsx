import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../shared/components/Icon';

/**
 * Cartão de recorde dos espaços de treino (Corrida e Musculação): título com
 * ícone (rótulo discreto ou chip), selo "Recente", valor em destaque e
 * detalhe. `primary` dá o brilho vermelho dos destaques; `locked`, a borda
 * tracejada de uma marca ainda não alcançada. Use dentro de uma lista
 * `.record-cards__grid`.
 */
export function RecordCard({
  title,
  icon,
  chip = false,
  titleAs: Title = 'span',
  recent = false,
  primary = false,
  locked = false,
  value,
  progress,
  meta,
  children,
}: {
  title: ReactNode;
  icon: IconName;
  /** Título em chip (marcas e exercícios) em vez do rótulo discreto. */
  chip?: boolean;
  /** Elemento do título; um cabeçalho quando os cartões formam uma lista longa. */
  titleAs?: 'span' | 'h5';
  recent?: boolean;
  primary?: boolean;
  locked?: boolean;
  value?: ReactNode;
  /** Barra entre o valor e o detalhe (marca bloqueada). */
  progress?: ReactNode;
  meta: ReactNode;
  /** Conteúdo complementar ao fim do cartão, como detalhes recolhidos. */
  children?: ReactNode;
}) {
  return (
    <li
      className="record-card"
      data-primary={primary || undefined}
      data-locked={locked || undefined}
    >
      <div className="record-card__head">
        <Title className={chip ? 'record-card__chip' : 'record-card__label'}>
          <Icon name={icon} size={chip ? 14 : 16} />
          {title}
        </Title>
        {recent && <span className="record-card__badge">Recente</span>}
      </div>
      {value !== undefined && (
        <strong className="record-card__value">{value}</strong>
      )}
      {progress}
      <p className="record-card__meta">{meta}</p>
      {children}
    </li>
  );
}
