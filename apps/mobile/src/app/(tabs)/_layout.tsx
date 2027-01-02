import { appTabs, TabButton } from '@/components/tab-button';
import { dealGroups } from '@/lib/exchange-words';
import { useChats, useMe, useMyExchanges } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  const theme = useTheme();
  const isMember = useMe().data?.state === 'active';
  const exchanges = useMyExchanges(isMember).data;
  const hasNews = useChats(isMember).data?.some(({ unread }) => unread > 0) === true;
  const isNeeded =
    hasNews || (exchanges !== undefined && dealGroups(exchanges).needsYou.length > 0);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarStyle: {
          backgroundColor: theme.bgPrimary,
          borderTopColor: theme.borderSubtle,
          borderTopWidth: 1,
          elevation: 0,
        },
      }}
    >
      {appTabs.map(({ name, label, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: label,
            tabBarButton: (props) => (
              <TabButton
                {...props}
                label={label}
                icon={icon}
                dot={name === 'exchanges' && isNeeded}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
