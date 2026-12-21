import { tr, useLocale } from '../../../shared/i18n/index';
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
  useLocale();
  return <CatalogItemPicker
    {...props}
    itemName={tr('skill_noun')}
    placeholder={tr('start_typing_a_skill')}
    notFoundMessage={tr('no_skills_found_try_a_different_search')}
    searchItems={searchSkills}
    createItem={createSkill}
  />;
}
