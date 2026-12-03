import { avatarPreset, iniciais } from "./profile";

type AvatarProps = {
  nome: string;
  avatar: string | null | undefined;
  tamanho: "sm" | "lg";
};

export default function Avatar({ nome, avatar, tamanho }: AvatarProps) {
  const preset = avatarPreset(avatar);

  return (
    <span className={`slt-avatar slt-avatar--${tamanho}`} aria-hidden="true">
      {preset ? (
        <img className="slt-avatar__img" src={preset} alt="" />
      ) : (
        <span className="slt-avatar__initials">{iniciais(nome)}</span>
      )}
    </span>
  );
}
