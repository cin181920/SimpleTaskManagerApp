import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Task, RootStackParamList } from './task';
import { useNavigation, useRoute, RouteProp, NavigationProp, useFocusEffect } from '@react-navigation/native';
import { database } from './database';

type DetailTaskScreenRouteProp = RouteProp<RootStackParamList, 'Detail'>;

const DetailTaskScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const route = useRoute<DetailTaskScreenRouteProp>();
  const params = route.params;
  
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);

  // 🔹 Function untuk load task dari database
  const loadTask = useCallback(async () => {
    try {
      setLoading(true);
      
      // Load fresh data dari database menggunakan ID dari params
      if (params?.id) {
        const loadedTask = await database.getTaskById(params.id);
        setTask(loadedTask);
      }
    } catch (error) {
      console.error('Error loading task:', error);
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  // 🔹 Load task pertama kali
  useEffect(() => {
    loadTask();
  }, [loadTask]);

  // 🔹 KUNCI: Reload task setiap kali screen menjadi focus (kembali dari Edit)
  useFocusEffect(
    useCallback(() => {
      console.log('Screen focused, reloading task...');
      loadTask();
    }, [loadTask])
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#f9fafb" />
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={{ marginTop: 12, fontSize: 16, color: '#6b7280' }}>
          Loading task...
        </Text>
      </View>
    );
  }

  if (!task) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#f9fafb" />
        <Ionicons name="alert-circle-outline" size={64} color="#ef4444" />
        <Text style={{ fontSize: 18, fontWeight: '600', color: '#1f2937', marginTop: 16 }}>
          Task not found
        </Text>
        <Text style={{ fontSize: 14, color: '#6b7280', marginTop: 8, textAlign: 'center' }}>
          This task may have been deleted or is no longer available
        </Text>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={{ 
            marginTop: 24, 
            paddingHorizontal: 24,
            paddingVertical: 12, 
            backgroundColor: '#3b82f6', 
            borderRadius: 10 
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Task Details</Text>
        <TouchableOpacity
          onPress={() => {
            navigation.navigate('Edit', {
              id: task.id,
              title: task.title,
              description: task.description,
              completed: task.completed.toString(),
            });
          }}
          style={styles.editButton}
        >
          <Ionicons name="create-outline" size={24} color="#3b82f6" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          {/* Status Badge */}
          <View style={styles.statusBadgeContainer}>
            <View
              style={[
                styles.statusBadge,
                task.completed
                  ? styles.statusBadgeCompleted
                  : styles.statusBadgePending,
              ]}
            >
              <Ionicons
                name={task.completed ? 'checkmark-circle' : 'time'}
                size={18}
                color={task.completed ? '#16a34a' : '#d97706'}
              />
              <Text
                style={[
                  styles.statusText,
                  task.completed
                    ? styles.statusTextCompleted
                    : styles.statusTextPending,
                ]}
              >
                {task.completed ? 'Completed' : 'Pending'}
              </Text>
            </View>
          </View>

          {/* Created Date */}
          <View style={styles.infoRow}>
            <View style={styles.iconLabelContainer}>
              <Ionicons name="calendar-outline" size={20} color="#6b7280" />
              <Text style={styles.label}>Created</Text>
            </View>
            <Text style={styles.value}>
              {new Date(task.createdAt).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </Text>
          </View>

          {/* Updated Date */}
          {task.updatedAt && task.updatedAt !== task.createdAt && (
            <View style={styles.infoRow}>
              <View style={styles.iconLabelContainer}>
                <Ionicons name="time-outline" size={20} color="#6b7280" />
                <Text style={styles.label}>Last Updated</Text>
              </View>
              <Text style={styles.value}>
                {new Date(task.updatedAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </Text>
            </View>
          )}

          <View style={styles.divider} />

          {/* Title */}
          <View style={styles.infoRow}>
            <View style={styles.iconLabelContainer}>
              <Ionicons name="text-outline" size={20} color="#6b7280" />
              <Text style={styles.label}>Title</Text>
            </View>
            <Text style={styles.valueTitle}>{task.title}</Text>
          </View>

          {/* Description */}
          <View style={styles.infoRow}>
            <View style={styles.iconLabelContainer}>
              <Ionicons name="document-text-outline" size={20} color="#6b7280" />
              <Text style={styles.label}>Description</Text>
            </View>
            {task.description ? (
              <Text style={styles.value}>{task.description}</Text>
            ) : (
              <Text style={[styles.value, { color: '#9ca3af', fontStyle: 'italic' }]}>
                No description provided
              </Text>
            )}
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: '600', color: '#1f2937' },
  editButton: { padding: 4 },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 24 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statusBadgeContainer: {
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  statusBadgeCompleted: { backgroundColor: '#f0fdf4' },
  statusBadgePending: { backgroundColor: '#fef3c7' },
  statusText: { fontSize: 14, fontWeight: '600' },
  statusTextCompleted: { color: '#16a34a' },
  statusTextPending: { color: '#d97706' },
  infoRow: { 
    marginBottom: 20,
  },
  iconLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: { 
    fontSize: 15, 
    color: '#374151', 
    lineHeight: 22,
    paddingLeft: 28,
  },
  valueTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    lineHeight: 26,
    paddingLeft: 28,
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 16,
  },
});

export default DetailTaskScreen;