import React, { useMemo, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { dataService } from 'librechat-data-provider';
import { Label, OGDialog, OGDialogTrigger } from '@librechat/client';
import type t from 'librechat-data-provider';
import Description, { getPlainDescription } from '~/components/ui/Description';
import { useLocalize, TranslationKeys, useAgentCategories } from '~/hooks';
import { useGetStartupConfig } from '~/data-provider';
import AgentDetailContent from './AgentDetailContent';
import { cn, renderAgentAvatar } from '~/utils';
import AgentContact from './AgentContact';

interface AgentCardProps {
  agent: t.Agent;
  onSelect?: (agent: t.Agent) => void;
  className?: string;
}

/**
 * Card component to display agent information with integrated detail dialog
 */
const AgentCard: React.FC<AgentCardProps> = ({ agent, onSelect, className = '' }) => {
  const localize = useLocalize();
  const { categories } = useAgentCategories();
  const [isOpen, setIsOpen] = useState(false);
  const description = useMemo(() => getPlainDescription(agent.description), [agent.description]);
  const { data: startupConfig } = useGetStartupConfig();
  const verificationEnabled = startupConfig?.interface?.marketplace?.verification !== false;
  const usageWindowDays = startupConfig?.interface?.marketplace?.usageWindowDays ?? 30;
  const usageCount = agent.usage30d ?? 0;

  const categoryLabel = useMemo(() => {
    if (!agent.category) return '';

    const category = categories.find((cat) => cat.value === agent.category);
    if (category) {
      if (category.label && category.label.startsWith('com_')) {
        return localize(category.label as TranslationKeys);
      }
      return category.label;
    }

    return agent.category.charAt(0).toUpperCase() + agent.category.slice(1);
  }, [agent.category, categories, localize]);

  const { data: latestReview } = useQuery({
    queryKey: ['agentReview', agent.id],
    queryFn: () => dataService.getAgentLatestReview(agent.id),
    enabled: verificationEnabled && !!agent.id,
    staleTime: 5 * 60 * 1000,
  });

  const isVerified = verificationEnabled && latestReview?.verified === true;
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && onSelect) {
      onSelect(agent);
    }
  };

  return (
    <OGDialog open={isOpen} onOpenChange={handleOpenChange}>
      <OGDialogTrigger asChild>
        <div
          className={cn(
            'group relative flex h-32 gap-5 overflow-hidden rounded-xl',
            'cursor-pointer select-none px-6 pb-4 pt-8',
            'bg-surface-tertiary transition-colors duration-150 hover:bg-surface-hover',
            'md:h-36 lg:h-40',
            '[&_*]:cursor-pointer',
            className,
          )}
          aria-label={localize('com_agents_agent_card_label', {
            name: agent.name,
            description,
          })}
          aria-describedby={description ? `agent-${agent.id}-description` : undefined}
          tabIndex={0}
          role="button"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsOpen(true);
            }
          }}
        >
          {/* Category and Verified badges - top right */}
          <div className="absolute right-4 top-3 flex items-center gap-2">
            {isVerified && (
              <span className="flex items-center gap-1 rounded-md bg-blue-500 px-2 py-0.5 text-xs font-medium text-white">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                {localize('com_agents_verified_badge')}
              </span>
            )}
            {categoryLabel && (
              <span className="rounded-md bg-surface-hover px-2 py-0.5 text-xs text-text-secondary">
                {categoryLabel}
              </span>
            )}
          </div>

          <p
            className="pointer-events-none absolute bottom-3 right-6 text-xs text-text-secondary"
            aria-label={localize('com_agents_usage_description', {
              count: usageCount,
              days: usageWindowDays,
            })}
          >
            {localize('com_agents_usage_count', { count: usageCount })}
          </p>

          {/* Avatar */}
          <div className="flex-shrink-0 self-center">
            <div className="overflow-hidden rounded-full shadow-[0_0_15px_rgba(0,0,0,0.3)] dark:shadow-[0_0_15px_rgba(0,0,0,0.5)]">
              {renderAgentAvatar(agent, { size: 'sm', showBorder: false })}
            </div>
          </div>

          {/* Content */}
          <div className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden">
            {/* Agent name */}
            <Label className="line-clamp-2 text-base font-semibold text-text-primary md:text-lg">
              {agent.name}
            </Label>

            {/* Agent description */}
            {description && (
              <Description
                as="p"
                id={`agent-${agent.id}-description`}
                className="mt-0.5 line-clamp-2 text-sm leading-snug text-text-secondary md:line-clamp-5"
                aria-label={localize('com_agents_description_card', {
                  description,
                })}
                description={description}
                plainText
              />
            )}

            <AgentContact
              agent={agent}
              className="mt-1 text-xs text-text-secondary [&_a]:font-normal [&_a]:text-text-secondary"
            />
          </div>
        </div>
      </OGDialogTrigger>

      <AgentDetailContent agent={agent} />
    </OGDialog>
  );
};

export default AgentCard;
