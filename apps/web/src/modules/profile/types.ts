/** Gênero do personagem, escolhido em Editar perfil; `null` = não informado. */
export type PlayerGender = 'male' | 'female';
export const playerGenders = ['male', 'female'] as const;
export const genderLabels: Record<PlayerGender, string> = {
  male: 'Homem',
  female: 'Mulher',
};
export interface LegacyPlayerProfile {
  name: string;
  initials: string;
  title: string;
  journey: string;
  joined: string;
  focus: string;
}
export interface PlayerProfile extends LegacyPlayerProfile {
  /**
   * Acrescentado na v9. `null` ou ausente = não informado: estados v9 gravados
   * antes do campo existir continuam válidos, sem migração.
   */
  gender?: PlayerGender | null;
}
