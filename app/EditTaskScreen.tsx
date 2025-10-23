import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Task, TaskFormData, TaskFormErrors, RootStackParamList } from './task';
import { database } from './database';
import { useNavigation, useRoute, RouteProp, NavigationProp, CommonActions } from '@react-navigation/native';

type EditTaskScreenRouteProp = RouteProp<RootStackParamList, 'Edit'>;

const EditTaskScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const route = useRoute<EditTaskScreenRouteProp>();
  const params = route.params;
  
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState<TaskFormData>({
    title: '',
    description: '',
  });
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // 🔹 Load task ONCE saat mount
  useEffect(() => {
    const loadTask = async () => {
      try {
        let loadedTask: Task | null = null;

        // Load dari database menggunakan ID
        if (params?.id) {
          loadedTask = await database.getTaskById(params.id);
        }

        if (loadedTask) {
          setTask(loadedTask);
          setFormData({
            title: loadedTask.title,
            description: loadedTask.description,
          });
        } else {
          Alert.alert('Error', 'Task not found', [
            { text: 'OK', onPress: () => navigation.goBack() }
          ]);
        }
      } catch (error) {
        console.error('Error loading task:', error);
        Alert.alert('Error', 'Failed to load task', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } finally {
        setLoading(false);
      }
    };

    loadTask();
  }, [params?.id]);

  // 🔹 Deteksi perubahan form
  useEffect(() => {
    if (!task) return;
    
    const changed =
      formData.title.trim() !== task.title ||
      formData.description.trim() !== task.description;
    setHasChanges(changed);
  }, [formData.title, formData.description, task?.title, task?.description]);

  // 🔹 Validasi form
  const validateForm = (): boolean => {
    const newErrors: TaskFormErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    } else if (formData.title.trim().length < 3) {
      newErrors.title = 'Title must be at least 3 characters';
    } else if (formData.title.trim().length > 100) {
      newErrors.title = 'Title must be less than 100 characters';
    }

    if (formData.description.trim().length > 500) {
      newErrors.description = 'Description must be less than 500 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 🔹 Simpan perubahan task
  const handleSave = async () => {
    if (!task) return;
    if (!validateForm()) return;
    if (!hasChanges) {
      Alert.alert('No Changes', 'No changes were made to the task');
      return;
    }

    try {
      setIsSaving(true);

      const updatedTask: Task = {
        ...task,
        title: formData.title.trim(),
        description: formData.description.trim(),
        updatedAt: new Date().toISOString(),
      };

      const success = await database.updateTask(updatedTask);

      if (success) {
        Alert.alert('Success', 'Task updated successfully!', [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]);
      } else {
        Alert.alert('Error', 'Failed to update task');
      }
    } catch (error) {
      console.error('Update task error:', error);
      Alert.alert('Error', 'An error occurred while updating task');
    } finally {
      setIsSaving(false);
    }
  };

  // 🔹 Batal edit
  const handleCancel = () => {
    if (hasChanges) {
      Alert.alert(
        'Discard Changes?',
        'You have unsaved changes. Are you sure you want to discard them?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => navigation.goBack() },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  // 🔹 Hapus task
  const handleDelete = () => {
    if (!task) return;
    
    Alert.alert('Delete Task', `Are you sure you want to delete "${task.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const success = await database.deleteTask(task.id);
          if (success) {
            Alert.alert('Deleted', 'Task deleted successfully', [
              { 
                text: 'OK', 
                onPress: () => {
                  // Navigate back to Home and reset stack
                  navigation.dispatch(
                    CommonActions.reset({
                      index: 0,
                      routes: [{ name: 'Home' }],
                    })
                  );
                }
              }
            ]);
          } else {
            Alert.alert('Error', 'Failed to delete task');
          }
        },
      },
    ]);
  };

  // 🔹 Loading state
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

  // 🔹 Task not found
  if (!task) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#f9fafb" />
        <Text style={{ fontSize: 16, color: '#6b7280', marginBottom: 20 }}>
          Task not found
        </Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ padding: 12, backgroundColor: '#3b82f6', borderRadius: 8 }}
        >
          <Text style={{ color: '#fff', fontWeight: '600' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel} style={styles.headerButton}>
          <Ionicons name="close" size={28} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Task</Text>
        <TouchableOpacity
          onPress={handleSave}
          style={[styles.headerButton, (isSaving || !hasChanges) && styles.headerButtonDisabled]}
          disabled={isSaving || !hasChanges}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#3b82f6" />
          ) : (
            <Text
              style={[
                styles.saveButtonText,
                !hasChanges && styles.saveButtonTextDisabled,
              ]}
            >
              Save
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
        {/* Status Badge */}
        <View style={styles.statusContainer}>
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
              size={16}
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

          <Text style={styles.dateText}>
            Created:{' '}
            {new Date(task.createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>

        {/* Form Title */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>
            Title <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={[styles.input, errors.title && styles.inputError]}
            placeholder="Enter task title"
            value={formData.title}
            onChangeText={(text) => {
              setFormData({ ...formData, title: text });
              if (errors.title) setErrors({ ...errors, title: undefined });
            }}
            maxLength={100}
            placeholderTextColor="#9ca3af"
          />
          {errors.title && (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={styles.errorText}>{errors.title}</Text>
            </View>
          )}
          <Text style={styles.characterCount}>{formData.title.length}/100</Text>
        </View>

        {/* Form Description */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[
              styles.input,
              styles.textArea,
              errors.description && styles.inputError,
            ]}
            placeholder="Enter task description (optional)"
            value={formData.description}
            onChangeText={(text) => {
              setFormData({ ...formData, description: text });
              if (errors.description)
                setErrors({ ...errors, description: undefined });
            }}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            maxLength={500}
            placeholderTextColor="#9ca3af"
          />
          {errors.description && (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={styles.errorText}>{errors.description}</Text>
            </View>
          )}
          <Text style={styles.characterCount}>
            {formData.description.length}/500
          </Text>
        </View>

        {/* Info Box */}
        {hasChanges && (
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={20} color="#3b82f6" />
            <Text style={styles.infoText}>
              You have unsaved changes. Don't forget to save!
            </Text>
          </View>
        )}

        {/* Delete Button */}
        <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={20} color="#ef4444" />
          <Text style={styles.deleteButtonText}>Delete Task</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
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
  headerButton: { padding: 4, minWidth: 60 },
  headerButtonDisabled: { opacity: 0.5 },
  headerTitle: { fontSize: 20, fontWeight: '600', color: '#1f2937' },
  saveButtonText: { fontSize: 16, fontWeight: '600', color: '#3b82f6' },
  saveButtonTextDisabled: { color: '#9ca3af' },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 24 },
  statusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  statusBadgeCompleted: { backgroundColor: '#f0fdf4' },
  statusBadgePending: { backgroundColor: '#fef3c7' },
  statusText: { fontSize: 14, fontWeight: '600' },
  statusTextCompleted: { color: '#16a34a' },
  statusTextPending: { color: '#d97706' },
  dateText: { fontSize: 12, color: '#9ca3af' },
  formGroup: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: '600', color: '#1f2937', marginBottom: 8 },
  required: { color: '#ef4444' },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1f2937',
  },
  inputError: { borderColor: '#ef4444' },
  textArea: { minHeight: 120, paddingTop: 14 },
  errorContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  errorText: { fontSize: 14, color: '#ef4444', marginLeft: 4 },
  characterCount: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'right',
    marginTop: 4,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  infoText: { flex: 1, fontSize: 14, color: '#1e40af', marginLeft: 4 },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef2f2',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
    gap: 8,
  },
  deleteButtonText: { fontSize: 16, fontWeight: '600', color: '#ef4444' },
});

export default EditTaskScreen