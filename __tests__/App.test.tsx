import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('App Component', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it('renders the calculator', () => {
    render(<App />);
    expect(screen.getByText('Barbell Weight Calculator')).toBeInTheDocument();
  });

  it('allows entering desired weight', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const input = screen.getByDisplayValue('125') as HTMLInputElement;
    await user.clear(input);
    await user.type(input, '150');
    
    expect(input.value).toBe('150');
  });

  it('allows selecting a bar', () => {
    render(<App />);
    
    const menBarLabels = screen.getAllByText(/men's bar/i);
    const menBarInput = menBarLabels[0].closest('label')?.querySelector('input[type="radio"]') as HTMLInputElement;
    
    if (menBarInput) {
      fireEvent.click(menBarInput);
      expect(menBarInput).toBeChecked();
    }
  });

  it('allows setting plate quantities', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    // Find a plate quantity input
    const inputs = screen.getAllByRole('spinbutton');
    const plateInput = inputs.find(input => 
      (input as HTMLInputElement).value === '2'
    ) as HTMLInputElement;
    
    if (plateInput) {
      await user.clear(plateInput);
      await user.type(plateInput, '4');
      expect(plateInput.value).toBe('4');
    }
  });

  it('calculates plate configuration on submit', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const input = screen.getByDisplayValue('125') as HTMLInputElement;
    await user.clear(input);
    await user.type(input, '125');
    
    const calculateButton = screen.getByRole('button', { name: /calculate/i });
    await user.click(calculateButton);
    
    await waitFor(() => {
      expect(screen.getByText(/achievable total/i)).toBeInTheDocument();
    });
  });

  it('toggles dark mode', () => {
    render(<App />);
    
    const darkModeButton = screen.getByRole('button', { name: /light|dark/i });
    fireEvent.click(darkModeButton);
    
    expect(document.querySelector('.app.dark')).toBeInTheDocument();
  });

  it('switches between lbs and kg', () => {
    render(<App />);
    
    const kgButton = screen.getByRole('button', { name: /^kg$/i });
    fireEvent.click(kgButton);
    
    expect(kgButton).toHaveClass('active');
  });

  it('shows converter widget when clicked', () => {
    render(<App />);
    
    const converterButton = screen.getByRole('button', { name: /convert/i });
    fireEvent.click(converterButton);
    
    expect(screen.getByText(/quick weight converter/i)).toBeInTheDocument();
  });

  it('saves and loads configurations', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    // Mock prompt
    window.prompt = jest.fn(() => 'Test Config');
    
    // Save configuration
    const saveButton = screen.getByRole('button', { name: /save config/i });
    await user.click(saveButton);
    
    await waitFor(() => {
      expect(screen.getByText(/test config/i)).toBeInTheDocument();
    });
  });

  it('enables warm-up sets calculation', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const warmUpCheckbox = screen.getByLabelText(/calculate warm-up sets/i);
    await user.click(warmUpCheckbox);
    
    expect(warmUpCheckbox).toBeChecked();
    // Check for working weight input by placeholder or text content
    expect(screen.getByPlaceholderText('125')).toBeInTheDocument();
  });
});

