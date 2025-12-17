import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  computePlan,
  convertWeight as convertWeightUtil,
  type Unit,
  type BarOption,
  type PlanResult
} from './utils/calculator';

type PlateInfo = {
  weight: number;
  color: string;
  label: string;
};

type WarmUpSet = {
  percentage: number;
  weight: number;
  plates: PlanResult;
};

type SavedConfiguration = {
  id: string;
  name: string;
  unit: Unit;
  plateQuantities: Record<number, number>;
  barId: string;
  timestamp: number;
};

const BAR_OPTIONS_LBS: BarOption[] = [
  { id: 'trainer', label: 'Trainer Bar', weight: 15, maxTotal: 60 },
  { id: 'women', label: "Women's Bar", weight: 35, maxTotal: 300 },
  { id: 'men', label: "Men's Bar", weight: 45, maxTotal: 500 }
];

const BAR_OPTIONS_KG: BarOption[] = [
  { id: 'trainer', label: 'Trainer Bar', weight: 7, maxTotal: 27 },
  { id: 'women', label: "Women's Bar", weight: 15, maxTotal: 136 },
  { id: 'men', label: "Men's Bar", weight: 20, maxTotal: 227 }
];

const PLATES_LBS: PlateInfo[] = [
  { weight: 0.25, color: 'gray', label: '0.25 lb' },
  { weight: 0.5, color: 'gray', label: '0.5 lb' },
  { weight: 1, color: 'gray', label: '1 lb' },
  { weight: 2.5, color: 'gray', label: '2.5 lb' },
  { weight: 5, color: 'gray', label: '5 lb' },
  { weight: 10, color: 'gray', label: '10 lb' },
  { weight: 15, color: 'gray', label: '15 lb' },
  { weight: 25, color: 'gray', label: '25 lb' },
  { weight: 35, color: 'gray', label: '35 lb' },
  { weight: 45, color: 'gray', label: '45 lb' }
];

const PLATES_KG: PlateInfo[] = [
  // Small biscuits
  { weight: 0.5, color: 'white', label: '0.5 kg' },
  { weight: 1.0, color: 'green', label: '1.0 kg' },
  { weight: 1.5, color: 'yellow', label: '1.5 kg' },
  { weight: 2.0, color: 'blue', label: '2.0 kg' },
  { weight: 2.5, color: 'red', label: '2.5 kg' },
  // Full size competition plates
  { weight: 5, color: 'white', label: '5 kg' },
  { weight: 10, color: 'green', label: '10 kg' },
  { weight: 15, color: 'yellow', label: '15 kg' },
  { weight: 20, color: 'blue', label: '20 kg' },
  { weight: 25, color: 'red', label: '25 kg' }
];


export default function App() {
  const [unit, setUnit] = useState<Unit>('lbs');
  const [desiredWeight, setDesiredWeight] = useState(125);
  const [desiredWeightInput, setDesiredWeightInput] = useState('125');
  const [darkMode, setDarkMode] = useState(false);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const prevUnitRef = useRef<Unit>(unit);

  const barOptions = useMemo(() => (unit === 'lbs' ? BAR_OPTIONS_LBS : BAR_OPTIONS_KG), [unit]);
  const plateInfo = useMemo(() => (unit === 'lbs' ? PLATES_LBS : PLATES_KG), [unit]);

  const smallPlates = useMemo(() => {
    if (unit === 'lbs') {
      return plateInfo.filter((p) => p.weight <= 5);
    } else {
      return plateInfo.filter((p) => p.weight <= 2.5);
    }
  }, [plateInfo, unit]);

  const fullSizePlates = useMemo(() => {
    if (unit === 'lbs') {
      return plateInfo.filter((p) => p.weight > 5);
    } else {
      return plateInfo.filter((p) => p.weight > 2.5);
    }
  }, [plateInfo, unit]);

  // Helper function to get plate color for pills
  const getPlateColor = (weight: number): string => {
    if (unit === 'kg') {
      // Match plate by weight with tolerance for floating point precision
      const plate = plateInfo.find((p) => {
        const diff = Math.abs(p.weight - weight);
        return diff < 0.05; // Allow small tolerance for rounding
      });
      return plate ? plate.color : 'gray';
    }
    return 'gray'; // lbs plates are all gray
  };

  const [selectedBar, setSelectedBar] = useState<BarOption>(() => {
    const options = unit === 'lbs' ? BAR_OPTIONS_LBS : BAR_OPTIONS_KG;
    return options[0];
  });

  const [plateQuantities, setPlateQuantities] = useState<Record<number, number>>(() => {
    const plates = unit === 'lbs' ? PLATES_LBS : PLATES_KG;
    return plates.reduce(
      (acc, plate) => {
        acc[plate.weight] = 2; // Default to 2 plates (1 per side)
        return acc;
      },
      {} as Record<number, number>
    );
  });

  const [showWarmUp, setShowWarmUp] = useState(false);
  const [workingWeight, setWorkingWeight] = useState(0);
  const [workingWeightInput, setWorkingWeightInput] = useState('');
  const [warmUpSets, setWarmUpSets] = useState<WarmUpSet[]>([]);
  const [savedConfigs, setSavedConfigs] = useState<SavedConfiguration[]>([]);
  const [showConverter, setShowConverter] = useState(false);
  const [converterValue, setConverterValue] = useState('');
  const [converterFromUnit, setConverterFromUnit] = useState<Unit>('lbs');

  // Update selected bar and available plates when unit changes
  useEffect(() => {
    const prevUnit = prevUnitRef.current;
    const options = unit === 'lbs' ? BAR_OPTIONS_LBS : BAR_OPTIONS_KG;
    const plates = unit === 'lbs' ? PLATES_LBS : PLATES_KG;

    setSelectedBar(options[0]);
    setPlateQuantities(
      plates.reduce(
        (acc, plate) => {
          acc[plate.weight] = 2; // Default to 2 plates (1 per side)
          return acc;
        },
        {} as Record<number, number>
      )
    );
    setResult(null);
    setError(null);
    setInfoMessage(null);
    setWarningMessage(null);

    // Convert desired weight when switching units (only if unit actually changed)
    if (prevUnit !== unit && prevUnit !== undefined) {
      if (prevUnit === 'lbs' && unit === 'kg') {
        const newWeight = Math.round((desiredWeight * 0.453592) * 10) / 10; // lbs to kg
        setDesiredWeight(newWeight);
        setDesiredWeightInput(newWeight.toString());
      } else if (prevUnit === 'kg' && unit === 'lbs') {
        const newWeight = Math.round(desiredWeight * 2.20462); // kg to lbs
        setDesiredWeight(newWeight);
        setDesiredWeightInput(newWeight.toString());
      }
    }

    prevUnitRef.current = unit;
  }, [unit]);

  const availablePlates = useMemo(
    () => plateInfo.filter((plate) => (plateQuantities[plate.weight] || 0) > 0).map((p) => p.weight),
    [plateQuantities, plateInfo]
  );

  // Load saved configurations from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('barbellConfigs');
      if (saved) {
        setSavedConfigs(JSON.parse(saved));
      }
    } catch (err) {
      console.error('Failed to load saved configurations:', err);
    }
  }, []);

  // Save configuration to localStorage
  const saveConfiguration = () => {
    const name = prompt('Enter a name for this configuration:');
    if (!name || name.trim() === '') return;

    const config: SavedConfiguration = {
      id: Date.now().toString(),
      name: name.trim(),
      unit,
      plateQuantities: { ...plateQuantities },
      barId: selectedBar.id,
      timestamp: Date.now()
    };

    const updated = [...savedConfigs, config];
    setSavedConfigs(updated);
    try {
      localStorage.setItem('barbellConfigs', JSON.stringify(updated));
      alert('Configuration saved!');
    } catch (err) {
      console.error('Failed to save configuration:', err);
      alert('Failed to save configuration.');
    }
  };

  // Load configuration from localStorage
  const loadConfiguration = (config: SavedConfiguration) => {
    if (config.unit !== unit) {
      setUnit(config.unit);
    }
    setPlateQuantities(config.plateQuantities);
    const options = config.unit === 'lbs' ? BAR_OPTIONS_LBS : BAR_OPTIONS_KG;
    const bar = options.find((b) => b.id === config.barId) || options[0];
    setSelectedBar(bar);
  };

  // Delete saved configuration
  const deleteConfiguration = (id: string) => {
    if (!confirm('Delete this saved configuration?')) return;
    const updated = savedConfigs.filter((c) => c.id !== id);
    setSavedConfigs(updated);
    try {
      localStorage.setItem('barbellConfigs', JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to delete configuration:', err);
    }
  };

  // Quick weight converter
  const convertWeight = (value: string, from: Unit): string => {
    if (value === '' || value === '.') return '';
    const num = parseFloat(value);
    if (isNaN(num) || num < 0) return '';

    const converted = convertWeightUtil(num, from);
    if (from === 'lbs') {
      return converted.toFixed(1);
    } else {
      return converted.toFixed(0);
    }
  };

  const calculateWarmUpSets = (weight: number, bar: BarOption): WarmUpSet[] => {
    const percentages = [0.5, 0.6, 0.7, 0.8];
    const sets: WarmUpSet[] = [];

    for (const percentage of percentages) {
      const warmUpWeight = weight * percentage;
      try {
        const plates = computePlan(warmUpWeight, bar, plateQuantities, unit);
        sets.push({
          percentage: percentage * 100,
          weight: warmUpWeight,
          plates
        });
      } catch (err) {
        // Skip if can't calculate for this percentage
      }
    }

    return sets;
  };

  const handleSubmit = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setError(null);
    setInfoMessage(null);
    setWarningMessage(null);
    setWarmUpSets([]);

    if (availablePlates.length === 0) {
      setResult(null);
      setError('Please add at least one plate to your inventory.');
      return;
    }

    // Determine which bar to actually use, respecting limits
    let barToUse = selectedBar;
    const menBar = barOptions.find((b) => b.id === 'men')!;

    if (desiredWeight > selectedBar.maxTotal) {
      if (selectedBar.id === 'trainer') {
        const womenBar = barOptions.find((b) => b.id === 'women')!;
        if (desiredWeight <= womenBar.maxTotal) {
          barToUse = womenBar;
          setInfoMessage(
            "Desired weight exceeds the Trainer Bar limit. Using the Women's Bar instead."
          );
        } else if (desiredWeight <= menBar.maxTotal) {
          barToUse = menBar;
          setInfoMessage(
            "Desired weight exceeds the Trainer Bar limit. Using the Men's Bar instead."
          );
        }
      } else if (selectedBar.id === 'women' && desiredWeight <= menBar.maxTotal) {
        barToUse = menBar;
        setInfoMessage(
          `Desired weight exceeds the ${selectedBar.label} limit. Using the Men's Bar instead.`
        );
      } else if (desiredWeight > menBar.maxTotal) {
        // Over men's bar rated guidance
        barToUse = menBar;
        setWarningMessage(
          "This weight exceeds the typical limit for many men's bars. Ensure your specific bar is rated for this load before proceeding."
        );
      }
    }

    try {
      const plan = computePlan(desiredWeight, barToUse, plateQuantities, unit);
      setResult(plan);

      // Calculate warm-up sets if enabled
      // Use working weight if provided, otherwise use desired weight
      if (showWarmUp) {
        const weightForWarmUp = workingWeight > 0 ? workingWeight : desiredWeight;
        const warmUps = calculateWarmUpSets(weightForWarmUp, barToUse);
        setWarmUpSets(warmUps);
      }
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to calculate.');
    }
  };

  const reset = () => {
    const defaultWeight = unit === 'lbs' ? 125 : 57; // ~125 lbs = ~57 kg
    setDesiredWeight(defaultWeight);
    setDesiredWeightInput(defaultWeight.toString());
    const options = unit === 'lbs' ? BAR_OPTIONS_LBS : BAR_OPTIONS_KG;
    setSelectedBar(options[0]);
    setPlateQuantities(
      plateInfo.reduce(
        (acc, plate) => {
          acc[plate.weight] = 2; // Default to 2 plates (1 per side)
          return acc;
        },
        {} as Record<number, number>
      )
    );
    setResult(null);
    setError(null);
    setInfoMessage(null);
    setWarningMessage(null);
    setShowWarmUp(false);
    setWorkingWeight(0);
    setWorkingWeightInput('');
    setWarmUpSets([]);
  };

  return (
    <div className={`app${darkMode ? ' dark' : ''}`}>
      <div className="header">
        <div>
          <h1 className="title">Barbell Weight Calculator</h1>
          <p className="description">
            Choose a bar, select available plates, and find the simplest load-out.
          </p>
        </div>
        <div className="header-controls">
          <button
            type="button"
            className="header-btn"
            onClick={() => setShowConverter(!showConverter)}
            title="Quick weight converter"
          >
            ⇄ Convert
          </button>
          <div className="unit-toggle">
            <button
              type="button"
              className={`unit-btn ${unit === 'lbs' ? 'active' : ''}`}
              onClick={() => setUnit('lbs')}
            >
              lbs
            </button>
            <button
              type="button"
              className={`unit-btn ${unit === 'kg' ? 'active' : ''}`}
              onClick={() => setUnit('kg')}
            >
              kg
            </button>
          </div>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setDarkMode((v) => !v)}
          >
            {darkMode ? '☾ Dark' : '☀ Light'}
          </button>
        </div>
      </div>

      {showConverter && (
        <div className="converter-widget">
          <div className="converter-header">
            <h3>Quick Weight Converter</h3>
            <button
              type="button"
              className="close-btn"
              onClick={() => setShowConverter(false)}
            >
              ×
            </button>
          </div>
          <div className="converter-content">
            <div className="converter-input-group">
              <input
                type="text"
                inputMode="decimal"
                className="converter-input"
                value={converterValue}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '' || /^\d*\.?\d*$/.test(value)) {
                    setConverterValue(value);
                  }
                }}
                placeholder="0"
              />
              <select
                className="converter-unit-select"
                value={converterFromUnit}
                onChange={(e) => setConverterFromUnit(e.target.value as Unit)}
              >
                <option value="lbs">lbs</option>
                <option value="kg">kg</option>
              </select>
            </div>
            <div className="converter-arrow">→</div>
            <div className="converter-result">
              {converterValue && converterValue !== '.' ? (
                <>
                  <strong>{convertWeight(converterValue, converterFromUnit)}</strong>
                  <span className="converter-unit">
                    {converterFromUnit === 'lbs' ? 'kg' : 'lbs'}
                  </span>
                </>
              ) : (
                <span className="muted">—</span>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="section">
          <h3>Desired total weight ({unit})</h3>
          <div className="input-row">
            <input
              type="text"
              inputMode="decimal"
              className="number-input"
              value={desiredWeightInput}
              onChange={(e) => {
                const value = e.target.value;
                // Allow empty string for better UX
                if (value === '') {
                  setDesiredWeightInput('');
                  setDesiredWeight(0);
                  return;
                }
                // Allow only numbers and one decimal point
                const numericRegex = unit === 'lbs'
                  ? /^\d*\.?\d*$/
                  : /^\d*\.?\d*$/;
                if (numericRegex.test(value)) {
                  setDesiredWeightInput(value);
                  const numValue = parseFloat(value);
                  if (!isNaN(numValue) && numValue >= 0) {
                    setDesiredWeight(numValue);
                  }
                }
              }}
              onBlur={(e) => {
                // On blur, ensure we have a valid number
                const value = e.target.value.trim();
                if (value === '' || value === '.') {
                  setDesiredWeightInput('0');
                  setDesiredWeight(0);
                } else {
                  const numValue = parseFloat(value);
                  if (!isNaN(numValue) && numValue >= 0) {
                    const formatted = unit === 'kg'
                      ? numValue.toFixed(1)
                      : numValue.toString();
                    setDesiredWeightInput(formatted);
                    setDesiredWeight(numValue);
                  }
                }
              }}
              onFocus={(e) => {
                // Select all text on focus for easier editing on mobile
                e.target.select();
              }}
            />
          </div>
        </div>

        <div className="section">
          <h3>Select bar</h3>
          <div className="bar-options">
            {barOptions.map((bar) => (
              <label key={bar.label} className="chip">
                <input
                  type="radio"
                  name="bar"
                  checked={selectedBar.id === bar.id}
                  onChange={() => setSelectedBar(bar)}
                />
                <span>
                  <strong>{bar.label}</strong> ({bar.weight} {unit})
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="section">
          <h3>Plate inventory</h3>
          <p className="section-description">Enter how many plates you have of each weight (total plates, not per side)</p>
          <div className="plate-grid">
            {smallPlates.map((plate) => (
              <div
                key={plate.weight}
                className={`plate-quantity-input plate-color-${plate.color}`}
                data-color={plate.color}
              >
                <label className="plate-label">{plate.label}</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  className="quantity-input"
                  value={plateQuantities[plate.weight] || 0}
                  onChange={(e) => {
                    const value = parseInt(e.target.value) || 0;
                    setPlateQuantities((prev) => ({ ...prev, [plate.weight]: Math.max(0, value) }));
                  }}
                />
              </div>
            ))}
          </div>
          <hr className="plate-divider" />
          <div className="plate-grid">
            {fullSizePlates.map((plate) => (
              <div
                key={plate.weight}
                className={`plate-quantity-input plate-color-${plate.color}`}
                data-color={plate.color}
              >
                <label className="plate-label">{plate.label}</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  className="quantity-input"
                  value={plateQuantities[plate.weight] || 0}
                  onChange={(e) => {
                    const value = parseInt(e.target.value) || 0;
                    setPlateQuantities((prev) => ({ ...prev, [plate.weight]: Math.max(0, value) }));
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="section">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={showWarmUp}
              onChange={(e) => setShowWarmUp(e.target.checked)}
            />
            <span>Calculate warm-up sets</span>
          </label>
          {showWarmUp && (
            <div style={{ marginTop: '12px' }}>
              <p className="section-description" style={{ marginBottom: '12px' }}>
                Warm-up sets will be calculated as percentages (50%, 60%, 70%, 80%) of your working weight.
                If you leave this blank, we'll use your desired total weight above.
              </p>
              <label className="input-label">
                Working weight ({unit}) <span className="muted">(optional)</span>
              </label>
              <input
                type="text"
                inputMode="decimal"
                className="number-input"
                placeholder={desiredWeight.toString()}
                value={workingWeightInput}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    setWorkingWeightInput('');
                    setWorkingWeight(0);
                    return;
                  }
                  const numericRegex = /^\d*\.?\d*$/;
                  if (numericRegex.test(value)) {
                    setWorkingWeightInput(value);
                    const numValue = parseFloat(value);
                    if (!isNaN(numValue) && numValue >= 0) {
                      setWorkingWeight(numValue);
                    }
                  }
                }}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value === '' || value === '.') {
                    setWorkingWeightInput('');
                    setWorkingWeight(0);
                  } else {
                    const numValue = parseFloat(value);
                    if (!isNaN(numValue) && numValue >= 0) {
                      const formatted = unit === 'kg' ? numValue.toFixed(1) : numValue.toString();
                      setWorkingWeightInput(formatted);
                      setWorkingWeight(numValue);
                    }
                  }
                }}
                onFocus={(e) => e.target.select()}
              />
            </div>
          )}
        </div>

        <div className="actions">
          <button type="submit" className="button primary">
            Calculate
          </button>
          <button type="button" className="button secondary" onClick={reset}>
            Reset
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={saveConfiguration}
            title="Save current plate inventory and bar selection"
          >
            💾 Save Config
          </button>
        </div>
      </form>

      {savedConfigs.length > 0 && (
        <div className="section saved-configs">
          <h3>Saved Configurations</h3>
          <div className="configs-list">
            {savedConfigs.map((config) => (
              <div key={config.id} className="config-item">
                <div className="config-info">
                  <strong>{config.name}</strong>
                  <span className="muted">
                    {config.unit.toUpperCase()} • {new Date(config.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <div className="config-actions">
                  <button
                    type="button"
                    className="config-btn load"
                    onClick={() => loadConfiguration(config)}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="config-btn delete"
                    onClick={() => deleteConfiguration(config.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="error">{error}</div>}
      {infoMessage && !error && <div className="error">{infoMessage}</div>}
      {warningMessage && !error && (
        <div className="error">
          {warningMessage}
        </div>
      )}

      {result && (
        <div className="results">
          <div className="result-line">
            Target: <strong>{result.targetTotal.toFixed(unit === 'kg' ? 1 : 0)} {unit}</strong> using{' '}
            <strong>{result.barUsed.label}</strong> ({result.barUsed.weight} {unit})
          </div>
          <div className="result-line">
            Achievable total: <strong>{result.achievableTotal.toFixed(unit === 'kg' ? 1 : 2)} {unit}</strong>{' '}
            {!result.exact && <span className="muted">(closest match)</span>}
          </div>

          {result.perSidePlates.length > 0 && (
            <>
              <div className="result-line">
                <strong>Plate math (per side):</strong>
              </div>
              <div className="plate-math">
                {result.perSidePlates
                  .sort((a, b) => b - a)
                  .map((plate, idx) => (
                    <span key={`${plate}-${idx}`}>
                      <span className="plate-math-value">
                        {plate.toFixed(unit === 'kg' ? 1 : 2)} {unit}
                      </span>
                      {idx < result.perSidePlates.length - 1 && <span className="plate-math-plus"> + </span>}
                    </span>
                  ))}
                <span className="plate-math-equals"> = </span>
                <strong className="plate-math-total">
                  {result.perSideTarget.toFixed(unit === 'kg' ? 1 : 2)} {unit}
                </strong>
              </div>

              <div className="barbell-diagram">
                <div className="barbell-side left-side">
                  {result.perSidePlates
                    .sort((a, b) => b - a)
                    .map((plate, idx) => {
                      const plateColor = getPlateColor(plate);
                      return (
                        <div
                          key={`left-${plate}-${idx}`}
                          className={`barbell-plate plate-color-${plateColor}`}
                          title={`${plate.toFixed(unit === 'kg' ? 1 : 2)} ${unit}`}
                        >
                          <span className="plate-weight-label">
                            {plate.toFixed(unit === 'kg' ? 1 : 0)}
                          </span>
                        </div>
                      );
                    })}
                </div>
                <div className="barbell-bar">
                  <div className="bar-center">{result.barUsed.weight} {unit}</div>
                </div>
                <div className="barbell-side right-side">
                  {result.perSidePlates
                    .sort((a, b) => b - a)
                    .map((plate, idx) => {
                      const plateColor = getPlateColor(plate);
                      return (
                        <div
                          key={`right-${plate}-${idx}`}
                          className={`barbell-plate plate-color-${plateColor}`}
                          title={`${plate.toFixed(unit === 'kg' ? 1 : 2)} ${unit}`}
                        >
                          <span className="plate-weight-label">
                            {plate.toFixed(unit === 'kg' ? 1 : 0)}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </>
          )}

          {result.perSidePlates.length === 0 && (
            <div className="barbell-diagram">
              <div className="barbell-side empty"></div>
              <div className="barbell-bar">
                <div className="bar-center">{result.barUsed.weight} {unit}</div>
              </div>
              <div className="barbell-side empty"></div>
            </div>
          )}
        </div>
      )}

      {warmUpSets.length > 0 && (
        <div className="results warm-up-results">
          <h3 style={{ marginTop: 0 }}>
            Warm-up Sets
            {workingWeight > 0 ? (
              <span className="muted" style={{ fontSize: '14px', fontWeight: 'normal', marginLeft: '8px' }}>
                (based on {workingWeight.toFixed(unit === 'kg' ? 1 : 0)} {unit} working weight)
              </span>
            ) : (
              <span className="muted" style={{ fontSize: '14px', fontWeight: 'normal', marginLeft: '8px' }}>
                (based on {desiredWeight.toFixed(unit === 'kg' ? 1 : 0)} {unit} desired weight)
              </span>
            )}
          </h3>
          {warmUpSets.map((set, idx) => (
            <div key={idx} className="warm-up-set">
              <div className="warm-up-header">
                <strong>{set.percentage}%</strong> - {set.weight.toFixed(unit === 'kg' ? 1 : 0)} {unit} total
                {set.plates.exact ? '' : <span className="muted"> (closest: {set.plates.achievableTotal.toFixed(unit === 'kg' ? 1 : 2)} {unit})</span>}
              </div>
              <div className="warm-up-plates">
                {set.plates.perSidePlates.length === 0 ? (
                  <span className="muted">Empty barbell</span>
                ) : (
                  set.plates.perSidePlates.map((plate, pIdx) => {
                    const plateColor = getPlateColor(plate);
                    return (
                      <span
                        className={`pill pill-color-${plateColor}`}
                        key={`${plate}-${pIdx}`}
                      >
                        {plate.toFixed(unit === 'kg' ? 1 : 2)} {unit}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


