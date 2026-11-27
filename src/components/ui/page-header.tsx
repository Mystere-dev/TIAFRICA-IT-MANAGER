import { StyleSheet, Text, View } from 'react-native';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {!!action && <View style={styles.action}>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 22 },
  copy: { flex: 1 },
  eyebrow: { color: '#6280a0', fontSize: 10, fontWeight: '900', letterSpacing: 1.3, textTransform: 'uppercase', marginBottom: 6 },
  title: { color: '#142f4d', fontSize: 27, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: '#7d8ca0', fontSize: 13, lineHeight: 19, marginTop: 6 },
  action: { alignItems: 'flex-end' },
});
