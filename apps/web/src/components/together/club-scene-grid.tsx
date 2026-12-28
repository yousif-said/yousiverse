import { CLUB_SCENES, type ClubScene } from "@yousiverse/api/drawings";
import { CLUB_SCENE_LABELS, ClubSceneArt } from "./club-scenes";

type Props = {
  chosen: ClubScene | undefined;
  onChoose: (scene: ClubScene) => void;
  disabled?: boolean;
};

export function ClubSceneGrid({ chosen, onChoose, disabled }: Props) {
  return (
    <fieldset className="club-scene-grid" aria-label="Club banner scenes">
      {CLUB_SCENES.map((scene) => (
        <button
          key={scene}
          type="button"
          className={scene === chosen ? "club-scene-opt is-active" : "club-scene-opt"}
          title={CLUB_SCENE_LABELS[scene]}
          aria-label={CLUB_SCENE_LABELS[scene]}
          aria-pressed={scene === chosen}
          disabled={disabled}
          onClick={() => onChoose(scene)}
        >
          <ClubSceneArt scene={scene} />
          <span className="club-scene-opt__label">{CLUB_SCENE_LABELS[scene]}</span>
        </button>
      ))}
    </fieldset>
  );
}
