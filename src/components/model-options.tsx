import { MODELS_BY_MAKER, OTHER_MODEL } from "@/lib/models";

export function ModelOptions() {
  return (
    <>
      {Object.entries(MODELS_BY_MAKER).map(([maker, models]) => (
        <optgroup key={maker} label={maker}>
          {models.map((model) => (
            <option key={model}>{model}</option>
          ))}
        </optgroup>
      ))}
      <option>{OTHER_MODEL}</option>
    </>
  );
}
