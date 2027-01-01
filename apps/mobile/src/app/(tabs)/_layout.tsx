import { appTabs, TabButton } from '@/components/tab-button';
import { useTheme } from '@/theme/use-theme';
import { Tabs } from 'expo-router';

/** Only tabs that exist. Search, List and Exchanges join when their screens are built. */
export default function TabsLayout() {
  const theme = useTheme();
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
            tabBarButton: (props) => <TabButton {...props} label={label} icon={icon} />,
          }}
        />
      ))}
    </Tabs>
  );
}
