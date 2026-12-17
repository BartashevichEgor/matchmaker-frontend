import { CatalogItemPicker } from '../../catalog/ui/CatalogItemPicker';
import { createSkill, searchSkills, type CatalogItem } from '../../../shared/lib/api/cards-api';

type SkillPickerProps = {
  value: CatalogItem[];
  onChange: (value: CatalogItem[]) => void;
  multiple: boolean;
  label: string;
  allowCreate?: boolean;
};

export function SkillPicker(props: SkillPickerProps) {
  return <CatalogItemPicker
    {...props}
    itemName="навык"
    placeholder="Начните вводить навык"
    notFoundMessage="Навыки не найдены. Выберите другой запрос."
    searchItems={searchSkills}
    createItem={createSkill}
  />;
}
